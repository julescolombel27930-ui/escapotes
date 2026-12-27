"""Vidéo d'un plat -> images nettes, et repérage d'une assiette qui tourne.

Deux façons de filmer donnent le même résultat vu de l'assiette :
  - on marche autour du plat posé : tout le décor défile ;
  - on reste assis et on fait tourner l'assiette : le décor, lui, ne bouge pas.
Dans le second cas il faut cacher le décor, sinon le calcul se cale dessus et
conclut que l'appareil est immobile.
"""

import cv2
import numpy as np

EXTENSIONS_VIDEO = {".mp4", ".mov", ".m4v", ".webm", ".avi", ".mkv", ".3gp"}


def _nettete(gris):
    h, l = gris.shape
    c = gris[h // 5:h - h // 5, l // 5:l - l // 5]
    return float(cv2.Laplacian(c, cv2.CV_64F).var())


def extraire(video, dossier, n=70, prefixe="v"):
    """Garde l'image la plus nette de chacune des n tranches de la vidéo."""
    cap = cv2.VideoCapture(str(video))
    if not cap.isOpened():
        return 0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 0
    ips = cap.get(cv2.CAP_PROP_FPS) or 30
    tranche = max(1.0, total / n) if total else ips / 3
    meilleure, note, courante, ecrites = None, -1.0, 0, 0

    def ecrire():
        nonlocal ecrites
        if meilleure is not None:
            cv2.imwrite(str(dossier / f"{prefixe}{ecrites:03d}.jpg"), meilleure,
                        [cv2.IMWRITE_JPEG_QUALITY, 96])
            ecrites += 1

    i = 0
    while True:
        ok, im = cap.read()
        if not ok:
            break
        if int(i / tranche) != courante:
            ecrire()
            courante, meilleure, note = int(i / tranche), None, -1.0
        e = 640 / max(im.shape[:2])
        petit = cv2.cvtColor(cv2.resize(im, None, fx=e, fy=e, interpolation=cv2.INTER_AREA),
                             cv2.COLOR_BGR2GRAY)
        s = _nettete(petit)
        if s > note:
            meilleure, note = im, s
        i += 1
    ecrire()
    cap.release()
    return ecrites


def _correlation(a, b, r):
    """Ressemblance locale (NCC) entre deux images, et contraste de la première."""
    k = (2 * r + 1, 2 * r + 1)
    ma, mb = cv2.blur(a, k), cv2.blur(b, k)
    va = cv2.blur(a * a, k) - ma * ma
    vb = cv2.blur(b * b, k) - mb * mb
    cab = cv2.blur(a * b, k) - ma * mb
    return cab / np.sqrt(np.maximum(va * vb, 1e-9)), np.minimum(va, vb)


def decor_immobile(chemins, cote=480):
    """Masques du décor si c'est l'assiette qui tourne, sinon None.

    On recale toutes les images sur celle du milieu, puis on prend la médiane :
    le décor immobile y reste net, ce qui tourne devient flou. Une zone qui
    ressemble à la médiane est donc du décor.
    """
    gris = []
    for c in chemins:
        im = cv2.imread(str(c), cv2.IMREAD_GRAYSCALE)
        e = cote / max(im.shape)
        gris.append(cv2.resize(im, None, fx=e, fy=e, interpolation=cv2.INTER_AREA))
    if len({g.shape for g in gris}) > 1:
        return None, 0.0
    h, l = gris[0].shape
    sift = cv2.SIFT_create(1500, contrastThreshold=0.02)
    traits = [sift.detectAndCompute(g, None) for g in gris]
    k0, d0 = traits[len(gris) // 2]
    if d0 is None:
        return None, 0.0
    p0 = np.array([k.pt for k in k0])
    recales, Hs = [], []
    for g, (k, d) in zip(gris, traits):
        H = np.eye(3)
        if d is not None and len(k) > 20:
            p = np.array([x.pt for x in k])
            m = [a for a, b in (x for x in cv2.BFMatcher().knnMatch(d, d0, k=2) if len(x) == 2)
                 if a.distance < 0.8 * b.distance]
            a, b = p[[x.queryIdx for x in m]], p0[[x.trainIdx for x in m]]
            # le décor bouge peu (main qui tremble), l'assiette beaucoup
            proche = np.linalg.norm(a - b, axis=1) < 0.12 * max(h, l) if len(m) else []
            if np.sum(proche) >= 12:
                M, _ = cv2.estimateAffinePartial2D(a[proche], b[proche], ransacReprojThreshold=3)
                if M is not None and 0.8 < np.hypot(M[0, 0], M[1, 0]) < 1.25:
                    H = np.vstack([M, [0, 0, 1]])
        Hs.append(H)
        recales.append(cv2.warpPerspective(g, H, (l, h), borderMode=cv2.BORDER_REPLICATE))
    mediane = np.median(np.stack(recales[::max(1, len(recales) // 40)]), 0).astype(np.float32)
    masques, parts = [], []
    for g, H in zip(gris, Hs):
        fond = cv2.warpPerspective(mediane, np.linalg.inv(H), (l, h), borderMode=cv2.BORDER_REPLICATE)
        ncc, var = _correlation(cv2.GaussianBlur(g, (0, 0), 1).astype(np.float32),
                                cv2.GaussianBlur(fond, (0, 0), 1), 7)
        texture = var > 12
        fixe = (ncc > 0.72) & texture
        parts.append(fixe.sum() / max(1, texture.sum()))
        fixe = cv2.morphologyEx(fixe.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
        masques.append(fixe > 0)
    return masques, float(np.median(parts))
