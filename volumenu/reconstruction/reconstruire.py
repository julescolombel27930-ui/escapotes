#!/usr/bin/env python3
"""Une cinquantaine de photos d'un plat -> un fichier .glb à l'échelle réelle.

    python reconstruire.py --photos dossier/ --sortie dossier/ --largeur-cm 27

Le dossier contient des photos, une vidéo, ou les deux. On peut tourner autour du
plat ou faire tourner l'assiette devant l'appareil : le programme le reconnaît.

Écrit plat.glb, apercu.webp et bilan.json dans --sortie. L'avancement sort sur
stdout, une ligne JSON par étape, pour que le serveur puisse l'afficher.
"""

import argparse
import io
import json
import math
import os
import shutil
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

os.environ.setdefault("GLOG_minloglevel", "2")

import cv2
import numpy as np
from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = 120_000_000
EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MIN_PHOTOS = 20
NB_IMAGES_VIDEO = 70
COTE_POSES = 1600     # plus grand n'affine pas les angles de vue, et coûte cher
COTE_COULEURS = 2560  # au-delà, la mémoire enfle sans gain visible sur un téléphone


class Echec(Exception):
    """Problème que le restaurateur peut corriger. Le message lui est montré."""


def dire(etape, progres):
    print(json.dumps({"etape": etape, "progres": round(float(progres), 3)}), flush=True)


# --- 1. Photos -------------------------------------------------------------

def preparer(dossier, travail, cote_max):
    from video import EXTENSIONS_VIDEO, extraire
    tous = sorted(Path(dossier).iterdir())
    fichiers = [p for p in tous if p.suffix.lower() in EXTENSIONS]
    videos = [p for p in tous if p.suffix.lower() in EXTENSIONS_VIDEO]
    if videos:
        images = travail / "extraits"
        images.mkdir(exist_ok=True)
        for k, v in enumerate(videos):
            extraire(v, images, max(40, NB_IMAGES_VIDEO // len(videos)), f"v{k}-")
        fichiers += sorted(images.iterdir())
        if len(fichiers) < MIN_PHOTOS:
            raise Echec("La vidéo est illisible ou trop courte. Filmez un tour complet, en 20 à "
                        "40 secondes.")
    if len(fichiers) < MIN_PHOTOS:
        raise Echec(f"Il faut au moins {MIN_PHOTOS} photos, il y en a {len(fichiers)}.")
    # Les angles de vue se calculent très bien en petit. Les couleurs, elles, viennent de
    # la version haute définition, gardée à part.
    sortie, hd = travail / "photos", travail / "hd"
    sortie.mkdir(exist_ok=True)
    hd.mkdir(exist_ok=True)

    def une(arg):
        i, f = arg
        try:
            im = ImageOps.exif_transpose(Image.open(f)).convert("RGB")
        except Exception:
            return None
        nom = f"{i:03d}.jpg"
        im.thumbnail((cote_max, cote_max), Image.LANCZOS)
        if max(im.size) > COTE_POSES:
            im.save(hd / nom, quality=95)
            im.thumbnail((COTE_POSES, COTE_POSES), Image.LANCZOS)
        im.save(sortie / nom, quality=95)
        gris = cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2GRAY)
        h, l = gris.shape
        coeur = gris[h // 5:h - h // 5, l // 5:l - l // 5]
        return nom, float(cv2.Laplacian(coeur, cv2.CV_64F).var())

    with ThreadPoolExecutor(os.cpu_count()) as ex:
        lues = [r for r in ex.map(une, enumerate(fichiers)) if r]
    if len(lues) < MIN_PHOTOS:
        raise Echec(f"Seulement {len(lues)} photos lisibles, il en faut {MIN_PHOTOS}.")
    mediane = np.median([n for _, n in lues])
    lues.sort(key=lambda r: -r[1])
    gardees = [r for i, r in enumerate(lues) if i < MIN_PHOTOS or r[1] > 0.2 * mediane]
    nettete = {nom: min(1.0, 0.5 + 0.5 * math.sqrt(n / (mediane + 1e-9))) for nom, n in gardees}
    for nom, _ in lues:
        if nom not in nettete:
            (sortie / nom).unlink()
    return sortie, nettete, len(fichiers)


# --- 2. Position de l'appareil pour chaque photo ----------------------------

def poses(photos, travail):
    import pycolmap
    pycolmap.logging.minloglevel = 2
    base = travail / "base.db"
    tailles = {Image.open(p).size for p in photos.iterdir()}
    # même téléphone = mêmes réglages optiques, ce qui stabilise le calcul
    mode = pycolmap.CameraMode.SINGLE if len(tailles) == 1 else pycolmap.CameraMode.AUTO
    from video import decor_immobile
    noms = sorted(p.name for p in photos.iterdir())
    decor, part = decor_immobile([photos / x for x in noms])
    tourne = decor is not None and part > 0.18
    ext = pycolmap.FeatureExtractionOptions()
    ext.sift.max_num_features = 4096
    lecture = pycolmap.ImageReaderOptions()
    lecture.camera_model = "SIMPLE_RADIAL"
    if tourne:
        # l'assiette tourne : on cache le décor, sinon le calcul se cale dessus
        dm = travail / "masques"
        dm.mkdir(exist_ok=True)
        for x, m in zip(noms, decor):
            l, h = Image.open(photos / x).size
            plein = cv2.resize(m.astype(np.uint8), (l, h), interpolation=cv2.INTER_NEAREST)
            cv2.imwrite(str(dm / f"{x}.png"), np.where(plein > 0, 0, 255).astype(np.uint8))
        lecture.mask_path = str(dm)
    pycolmap.extract_features(base, photos, camera_mode=mode, reader_options=lecture,
                              extraction_options=ext, device=pycolmap.Device.cpu)
    dire("poses", 0.3)
    pycolmap.match_exhaustive(base, device=pycolmap.Device.cpu)
    dire("poses", 0.6)
    # réglages allégés : même précision mesurée, presque deux fois plus rapide
    opt = pycolmap.IncrementalPipelineOptions()
    opt.ba_global_max_num_iterations = 20
    opt.ba_global_max_refinements = 2
    opt.ba_local_max_num_iterations = 15
    opt.ba_local_max_refinements = 1
    opt.ba_global_frames_ratio = opt.ba_global_points_ratio = 1.4
    opt.extract_colors = False
    recs = pycolmap.incremental_mapping(base, photos, travail / "sfm", opt)
    if not recs:
        raise Echec("Impossible de relier les images entre elles. Recommencez plus lentement, "
                    "avec plus de lumière, en gardant tout le plat dans l'image.")
    rec = max(recs.values(), key=lambda r: r.num_reg_images())
    total = len(list(photos.iterdir()))
    n = rec.num_reg_images()
    if n < max(12, 0.5 * total):
        raise Echec(f"Seules {n} images sur {total} se recoupent. Allez plus lentement et faites "
                    "un tour complet. Si l'assiette est unie, posez-la sur un set à motifs et "
                    "tournez autour.")
    rec.write(travail / "sfm")
    noms_hd = {p.name for p in (travail / "hd").glob("*.jpg")}
    if noms_hd >= {im.name for im in rec.images.values()}:
        photos = travail / "hd"
        for im in rec.images.values():
            l, h = Image.open(photos / im.name).size
            rec.cameras[im.camera_id].rescale(l, h)
        rec.write(travail / "sfm")
    pycolmap.undistort_images(travail / "plat", travail / "sfm", photos)
    masques = dict(zip(noms, decor)) if tourne else None
    return pycolmap.Reconstruction(travail / "plat" / "sparse"), n, total, masques


# --- 3. Où est le plat ? ----------------------------------------------------

def cadrer(rec, vues):
    """Centre visé par toutes les photos, rayon utile et plan de la table."""
    c = np.array([v["centre"] for v in vues])
    d = np.array([v["R"][2] for v in vues])
    M = np.eye(3)[None] - d[:, :, None] * d[:, None, :]
    centre = np.linalg.solve(M.sum(0), np.einsum("nij,nj->i", M, c))
    dist = np.linalg.norm(c - centre, axis=1)
    rayon = np.median([di * min(v["image"].shape[:2]) / 2 / v["K"][0, 0]
                       for di, v in zip(dist, vues)])
    pts = np.array([p.xyz for p in rec.points3D.values() if p.track.length() >= 3])
    proches = pts[np.linalg.norm(pts - centre, axis=1) < 1.6 * rayon]
    if len(proches) < 60:
        raise Echec("Pas assez de détails visibles autour du plat. Ajoutez de la lumière et un "
                    "set de table à motifs.")
    haut0 = (c - centre).mean(0)
    haut0 /= np.linalg.norm(haut0)
    n, o = plan_table(proches, haut0, 0.012 * rayon)
    return centre, rayon, n, o


def cadrer_tournant(rec, vues):
    """Vu de l'assiette, l'appareil décrit un cercle : son axe donne la verticale."""
    c = np.array([v["centre"] for v in vues])
    pts = np.array([p.xyz for p in rec.points3D.values() if p.track.length() >= 4])
    if len(pts) < 200:
        raise Echec("Pas assez de détails visibles sur l'assiette. Filmez avec plus de lumière, "
                    "le plat bien au centre de l'image.")
    mil = np.median(pts, 0)
    haut0 = np.linalg.svd(c - c.mean(0), full_matrices=False)[2][2]
    if (c.mean(0) - mil) @ haut0 < 0:
        haut0 = -haut0
    ecart = np.median(np.linalg.norm(pts - mil, axis=1))
    n, o = plan_table(pts, haut0, 0.03 * ecart, mini=0.9)
    # contour de l'assiette : les points du plan les plus éloignés du milieu
    plat = pts[np.abs((pts - o) @ n) < 0.12 * ecart]
    Q = repere_table(n)
    xz = ((plat - o) @ Q.T)[:, [0, 2]]
    m = np.median(xz, 0)
    for _ in range(10):
        r = np.linalg.norm(xz - m, axis=1)
        a = np.arctan2(*(xz - m).T)
        bord = []
        for k in range(24):
            q = np.where(np.abs(np.angle(np.exp(1j * (a - k * math.pi / 12)))) < math.pi / 24)[0]
            if len(q) > 8:
                bord.append(xz[q[np.argsort(r[q])[int(0.97 * len(q))]]])
        if len(bord) < 8:
            break
        b = np.array(bord)
        s = np.linalg.lstsq(np.c_[2 * b, np.ones(len(b))], (b ** 2).sum(1), rcond=None)[0]
        m = s[:2]
    rayon = float(np.median(np.linalg.norm(np.array(bord) - m, axis=1))) if len(bord) >= 8 \
        else float(np.percentile(np.linalg.norm(xz - m, axis=1), 97))
    centre = o + np.array([m[0], 0, m[1]]) @ Q
    return centre, 1.12 * rayon, n, o


def plan_table(pts, haut0, tol, essais=3000, mini=0.75):
    """RANSAC d'un plan à peu près perpendiculaire à la direction des caméras."""
    rng = np.random.default_rng(0)
    i = rng.integers(0, len(pts), (essais, 3))
    a = pts[i[:, 0]]
    n = np.cross(pts[i[:, 1]] - a, pts[i[:, 2]] - a)
    lg = np.linalg.norm(n, axis=1)
    ok = lg > 1e-12
    n, a = n[ok] / lg[ok, None], a[ok]
    n *= np.sign(n @ haut0)[:, None]
    ok = n @ haut0 > mini
    n, a = n[ok], a[ok]
    if not len(n):
        raise Echec("La table n'a pas été trouvée. Posez le plat bien à plat et photographiez-le "
                    "aussi de haut.")
    ech = pts if len(pts) < 4000 else pts[rng.choice(len(pts), 4000, replace=False)]
    h = np.abs(np.einsum("kj,kj->k", n, a)[:, None] - n @ ech.T)
    # à nombre de points comparable, la table est le plan le plus bas
    score = (h < tol).sum(1)
    k = int(np.argmax(score))
    n, o = n[k], a[k]
    for _ in range(4):
        dedans = pts[np.abs((pts - o) @ n) < tol]
        o = dedans.mean(0)
        m = np.linalg.svd(dedans - o, full_matrices=False)[2][2]
        n = m if m @ haut0 > 0 else -m
    return n, o


# --- 4. Profondeurs, nuage et surface ----------------------------------------

def voisines(vues, centre, n=4):
    """Photos à comparer : assez écartées pour trianguler, assez proches pour ressembler."""
    ang = angles_entre(vues, centre)
    choix = []
    for i in range(len(vues)):
        a = ang[i].copy()
        a[i] = 999
        malus = np.where(a < 5, (5 - a) * 4, np.abs(a - 12))
        malus[i] = 999
        ordre = np.argsort(malus)
        pris = []
        for j in ordre:
            if a[j] > 45 or len(pris) == n:
                break
            # varier les côtés : deux voisines quasi identiques n'apportent rien
            if all(ang[j, k] > 3 for k in pris):
                pris.append(int(j))
        choix.append(pris)
    return choix


def zone_libre(v, decor, rayon):
    """Pixels utiles : le disque de l'assiette, plus ce qui bouge au-dessus."""
    h, l = v["image"].shape[:2]
    a = np.linspace(0, 2 * math.pi, 90)
    cercle = np.stack([np.cos(a) * rayon, np.zeros(90), np.sin(a) * rayon], 1) * 1.02
    q = cercle @ v["R"].T + v["t"]
    p = q[:, :2] / q[:, 2:] * [v["K"][0, 0], v["K"][1, 1]] + [v["K"][0, 2], v["K"][1, 2]]
    libre = (cv2.resize(decor.astype(np.uint8), (l, h), interpolation=cv2.INTER_NEAREST) == 0)
    libre = libre.astype(np.uint8)
    cv2.fillConvexPoly(libre, p.round().astype(np.int32), 1)
    return libre


def angles_entre(vues, centre):
    d = np.array([v["centre"] - centre for v in vues])
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    return np.degrees(np.arccos(np.clip(d @ d.T, -1, 1)))


def niveau(vues, cote):
    """Toutes les photos en gris, à la même résolution réduite."""
    gris, Ks = [], []
    for v in vues:
        h, l = v["image"].shape[:2]
        e = min(1.0, cote / max(h, l))
        im = cv2.resize(v["image"], (round(l * e), round(h * e)), interpolation=cv2.INTER_AREA)
        K = v["K"].copy()
        K[0] *= im.shape[1] / l
        K[1] *= im.shape[0] / h
        gris.append(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY) / 255.0)
        Ks.append(K)
    dims = np.array([g.shape for g in gris], np.int64)
    pile = np.zeros((len(vues), dims[:, 0].max(), dims[:, 1].max()), np.float32)
    for i, g in enumerate(gris):
        pile[i, :g.shape[0], :g.shape[1]] = g
    return pile, dims, Ks


def bornes(K, dim, cam, rayon):
    """Intervalle de 1/z par pixel : la sphère qui entoure le plat, rien d'autre."""
    ys, xs = np.mgrid[0:dim[0], 0:dim[1]]
    r = np.stack([(xs - K[0, 2]) / K[0, 0], (ys - K[1, 2]) / K[1, 1], np.ones(xs.shape)], -1)
    rr = (r * r).sum(-1)
    rc = r @ cam
    delta = rc ** 2 - rr * (cam @ cam - rayon ** 2)
    s = np.sqrt(np.maximum(delta, 0))
    z0 = np.maximum((rc - s) / rr, 1e-3 * rayon)
    z1 = np.maximum((rc + s) / rr, 2e-3 * rayon)
    dedans = (delta > 0) & (rc > 0)
    return (np.where(dedans, 1 / z1, 0).astype(np.float32),
            np.where(dedans, 1 / z0, 0).astype(np.float32))


def profondeurs(vues, centre, rayon, cote, avance):
    return fusionner(vues, centre, *cartes_de_profondeur(vues, centre, rayon, cote, avance), avance)


def cartes_de_profondeur(vues, centre, rayon, cote, avance):
    from profondeur import normales, patchmatch
    niveaux = [niveau(vues, cote / 2), niveau(vues, cote)]
    choix = voisines(vues, centre)
    pile, dims, Ks = niveaux[-1]
    W = np.zeros_like(pile)
    cartes = []
    for i, v in enumerate(vues):
        js = choix[i]
        if len(js) < 2:
            cartes.append(None)
            continue
        cam = v["R"] @ centre + v["t"]
        w = gx = gy = None
        for (pl, dm, kk), iterations, amplitude in zip(niveaux, (4, 2), (0.5, 0.06)):
            g, K = np.ascontiguousarray(pl[i, :dm[i, 0], :dm[i, 1]]), kk[i]
            iK = np.linalg.inv(K)
            wmin, wmax = bornes(K, dm[i], cam, rayon)
            if "libre" in v:
                wmax[cv2.resize(v["libre"], (int(dm[i, 1]), int(dm[i, 0])),
                                interpolation=cv2.INTER_NEAREST) == 0] = 0
            A = np.array([kk[j] @ vues[j]["R"] @ v["R"].T @ iK for j in js], np.float32)
            b = np.array([kk[j] @ (vues[j]["t"] - vues[j]["R"] @ v["R"].T @ v["t"]) for j in js],
                         np.float32)
            if w is None:
                w, gx, gy = (np.zeros_like(g) for _ in range(3))
            else:
                e = g.shape[1] / w.shape[1]
                taille = (g.shape[1], g.shape[0])
                w = cv2.resize(cv2.medianBlur(w, 3), taille, interpolation=cv2.INTER_NEAREST)
                gx = cv2.resize(gx, taille, interpolation=cv2.INTER_NEAREST) / np.float32(e)
                gy = cv2.resize(gy, taille, interpolation=cv2.INTER_NEAREST) / np.float32(e)
                w = np.where(wmax > 0, np.clip(w, wmin, wmax), 0).astype(np.float32)
            c = patchmatch(g, K, iK, np.ascontiguousarray(pl[js]), dm[js], A, b, wmin, wmax,
                           w, gx, gy, iterations, amplitude)
        W[i, :g.shape[0], :g.shape[1]] = w
        cartes.append((w, c, normales(w, gx, gy, K), K, iK))
        avance((i + 1) / len(vues) * 0.92)
    return cartes, W, dims, Ks


def fusionner(vues, centre, cartes, W, dims, Ks, avance):
    """Nuage de points : on garde ce que trois photos confirment et qu'aucune majorité ne dément."""
    from profondeur import coherence, transparence
    ang = angles_entre(vues, centre)
    Ks = np.asarray(Ks)
    accord, sur = [None] * len(vues), np.zeros_like(W)

    def autres(i, combien):
        js = [int(j) for j in np.argsort(ang[i])[1:combien + 1] if cartes[int(j)] is not None]
        Rr = np.array([vues[j]["R"] @ vues[i]["R"].T for j in js])
        return js, Rr, np.array([vues[j]["t"] - R @ vues[i]["t"] for j, R in zip(js, Rr)])

    for i in range(len(vues)):
        if cartes[i] is None:
            continue
        w, c, _, K, iK = cartes[i]
        js, Rr, tr = autres(i, 10)
        accord[i] = coherence(w, c, K, iK, W[js], Ks[js], Rr, tr, dims[js], 1.5, 0.008, 0.55)
        sur[i, :w.shape[0], :w.shape[1]] = np.where(accord[i] >= 3, w, 0)
    pts, nrm, qui = [], [], []
    for i, v in enumerate(vues):
        if cartes[i] is None:
            continue
        _, _, n, K, iK = cartes[i]
        w = np.ascontiguousarray(sur[i, :n.shape[0], :n.shape[1]])
        # toutes les photos ont voix au chapitre : ce sont les plus éloignées qui voient à travers
        js, Rr, tr = autres(i, len(vues))
        dement = transparence(w, iK, sur[js], Ks[js], Rr, tr, dims[js], 0.012)
        ok = (w > 0) & ((dement < 2) | (dement < 0.5 * accord[i]))
        y, x = np.nonzero(ok)
        z = 1 / w[ok]
        p = np.stack([(x - K[0, 2]) / K[0, 0] * z, (y - K[1, 2]) / K[1, 1] * z, z], 1)
        pts.append((p - v["t"]) @ v["R"])
        nrm.append(n[ok] @ v["R"])
        qui.append(np.full(len(z), i, np.int16))
    avance(1.0)
    return np.concatenate(pts), np.concatenate(nrm), np.concatenate(qui)


def repere_table(n):
    """Rotation qui met la normale de la table sur l'axe Y."""
    a = np.array([1.0, 0, 0]) if abs(n[0]) < 0.8 else np.array([0, 0, 1.0])
    x = np.cross(n, np.cross(a, n))
    x /= np.linalg.norm(x)
    return np.stack([x, n, np.cross(x, n)])


def temoins(pts, qui, maille):
    """Nombre d'images différentes qui confirment chaque petit cube d'espace.

    Une vraie surface est vue sous beaucoup d'angles. Un faux relief, né d'un bout
    de décor pris pour l'assiette, n'est vu que par quelques images voisines.
    """
    g = np.floor(pts / maille).astype(np.int64)
    g -= g.min(0)
    t = g.max(0) + 1
    cle = (g[:, 0] * t[1] + g[:, 1]) * t[2] + g[:, 2]
    _, inv = np.unique(cle, return_inverse=True)
    paires = np.unique(inv.astype(np.int64) * 4096 + qui)
    return np.bincount(paires // 4096, minlength=inv.max() + 1)[inv]


def surface(pts, nrm, qui, rayon, triangles, bord=None, marque=lambda nom: None, finesse=8):
    """pts : repère table (Y vers le haut, table à y=0, plat vers l'origine)."""
    import open3d as o3d
    tourne = bord is not None
    if tourne:
        # hors de l'assiette, on ne garde que ce qui déborde en hauteur (une frite)
        rb, hb = bord
        d = np.hypot(pts[:, 0], pts[:, 2])
        ok = (pts[:, 1] > -0.25 * rb) & (pts[:, 1] < 1.2 * rb)
        ok &= (d < 0.985 * rb) | ((d < 1.35 * rb) & (pts[:, 1] > hb + 0.12 * rb))
        n = temoins(pts, qui, rb / 40)
        total = len(np.unique(qui))
        ok &= n >= np.where(d < 0.985 * rb, max(3, 0.08 * total), max(6, 0.3 * total))
        pts, nrm = pts[ok], nrm[ok]
    pc = o3d.geometry.PointCloud(o3d.utility.Vector3dVector(pts))
    pc.normals = o3d.utility.Vector3dVector(nrm)
    pc = pc.voxel_down_sample(rayon / (200 if finesse < 9 else 320))
    pc, _ = pc.remove_statistical_outlier(16, 2.0)
    marque("nuage")
    p = np.asarray(pc.points)
    # Hauteur de la table affinée avec le nuage dense, bien plus fourni
    bas = p[np.abs(p[:, 1]) < 0.03 * rayon]
    if len(bas) > 500 and not tourne:
        h, bords = np.histogram(bas[:, 1], 60)
        k = int(np.argmax(np.convolve(h, np.ones(3), "same")))
        y0 = (bords[k] + bords[k + 1]) / 2
        proche = bas[np.abs(bas[:, 1] - y0) < 0.006 * rayon]
        A = np.c_[proche[:, 0], proche[:, 2], np.ones(len(proche))]
        table = np.linalg.lstsq(A, proche[:, 1], rcond=None)[0]
    else:
        table = np.zeros(3)
    m, dens = o3d.geometry.TriangleMesh.create_from_point_cloud_poisson(pc, depth=finesse)
    marque("poisson")
    v = np.asarray(m.vertices)
    haut = v[:, 1] - (v[:, 0] * table[0] + v[:, 2] * table[1] + table[2])
    dist = np.asarray(o3d.geometry.PointCloud(o3d.utility.Vector3dVector(v))
                      .compute_point_cloud_distance(pc))
    d = np.hypot(v[:, 0], v[:, 2])
    if tourne:
        # Dans l'assiette on comble les creux jamais vus (sous les frites). Dehors, on ne
        # garde que la matière vraiment mesurée, au-dessus du bord.
        dedans = d < rb
        comble = dedans & (v[:, 1] > -0.02 * rb) & (dist < 0.16 * rb)
        dehors = ~dedans & (v[:, 1] > hb + 0.10 * rb) & (dist < 0.015 * rb)
        retirer = ~(comble | (dedans & (dist < 0.02 * rb)) | dehors)
    else:
        retirer = (haut < 0.010 * rayon) | (d > rayon) | (dist > 0.07 * rayon)
    m.remove_vertices_by_mask(retirer)
    m.remove_degenerate_triangles()
    if tourne:
        # bord bien rond : les triangles à cheval sont ramenés sur le cercle, et les
        # lambeaux de décor collés au bord sont rabattus à sa hauteur
        from assiette import debris, hauteur_bord
        v = np.asarray(m.vertices).copy()
        d = np.hypot(v[:, 0], v[:, 2])
        plan = hauteur_bord(p, rb, v)
        k = debris(v, np.asarray(m.triangles), plan, rb)
        v[k, 1] = plan[k]
        bas = v[:, 1] < hb + 0.10 * rb
        ourlet = (d > 0.95 * rb) & bas
        v[ourlet, 1] = np.minimum(v[ourlet, 1], plan[ourlet] + 0.012 * rb)
        # et la lèvre elle-même devient une courbe lisse : au bord, le relief mesuré hésite
        # entre l'assiette et la table, ce qui dessinait des dents de scie
        levre = (d > 0.95 * rb) & (d < rb) & bas
        ecart = np.clip(np.median((v[:, 1] - plan)[levre]), -0.03 * rb, 0.012 * rb) if levre.any() else 0
        k = np.clip((d / rb - 0.945) / 0.03, 0, 1) * bas
        v[:, 1] += k * (plan + ecart - v[:, 1])
        t = np.asarray(m.triangles)
        hors = (d > 0.985 * rb) & bas
        m.remove_triangles_by_mask(hors[t].all(1))
        v[hors, 0] *= 0.985 * rb / d[hors]
        v[hors, 2] *= 0.985 * rb / d[hors]
        m.vertices = o3d.utility.Vector3dVector(v)
        m.remove_unreferenced_vertices()
        m.remove_degenerate_triangles()
    # Garder le plat, pas la fourchette d'à côté
    lab, nb, aire = m.cluster_connected_triangles()
    lab, aire = np.asarray(lab), np.asarray(aire)
    if not len(aire):
        raise Echec("Le plat n'a pas pu être séparé de la table. Reprenez les photos avec plus de "
                    "lumière, sans reflet direct.")
    t = np.asarray(m.triangles)
    g = np.asarray(m.vertices)[t].mean(1)
    note = np.array([aire[k] * math.exp(-2 * np.hypot(*g[lab == k][:, [0, 2]].mean(0)) / rayon)
                     if aire[k] > 0.05 * aire.max() else 0 for k in range(len(aire))])
    m.remove_triangles_by_mask(lab != int(np.argmax(note)))
    m.remove_unreferenced_vertices()
    m = m.filter_smooth_taubin(5)
    if len(m.triangles) > triangles:
        m = m.simplify_quadric_decimation(triangles, boundary_weight=30.0 if tourne else 1.0)
    if tourne:  # le lissage et l'allègement ont un peu grignoté le cercle
        v = np.asarray(m.vertices).copy()
        d = np.hypot(v[:, 0], v[:, 2])
        aretes = np.sort(np.concatenate([np.asarray(m.triangles)[:, i] for i in ([0, 1], [1, 2], [2, 0])]), 1)
        u, n = np.unique(aretes, axis=0, return_counts=True)
        k = np.unique(u[n == 1])
        k = k[(d[k] > 0.96 * rb) & (d[k] < rb) & (v[k, 1] < hb + 0.10 * rb)]
        v[k] *= np.c_[0.985 * rb / d[k], np.ones(len(k)), 0.985 * rb / d[k]]
        m.vertices = o3d.utility.Vector3dVector(v)
    m.remove_degenerate_triangles()
    m.remove_duplicated_vertices()
    m.remove_unreferenced_vertices()
    filmees = len(m.triangles)
    if tourne:
        from assiette import dessous
        vd, fd = dessous(np.asarray(pc.points), rb)
        m += o3d.geometry.TriangleMesh(o3d.utility.Vector3dVector(vd), o3d.utility.Vector3iVector(fd))
    m.compute_vertex_normals()
    return (np.asarray(m.vertices).copy(), np.asarray(m.vertex_normals).copy(),
            np.asarray(m.triangles).copy(), len(pc.points), filmees)


# --- 5. Fichiers finaux ------------------------------------------------------

def equilibrer(tex, temoin, plat):
    """Retire une partie de la dominante orangée des ampoules et ravive le détail.

    temoin : couleurs prélevées sur le bord de l'assiette ; plat : sur tout ce qui est filmé.
    Les zones claires du bord servent de blanc, à deux conditions. La dominante doit être
    chaude : un bord bleuté est une assiette bleue, pas une ampoule. Et si autre chose de clair
    est déjà neutre (mozzarella, burrata), c'est que la lumière l'est aussi : on corrige
    d'autant moins, sinon le fromage virerait au bleu.
    """
    x = tex.astype(np.float32)

    def clairs(c, seuil):
        c = c.astype(np.float32)
        lum = c.max(1)
        return c[(lum >= max(60, np.percentile(lum, seuil))) & (c.min(1) > 0.5 * lum) & (lum < 250)]

    t = clairs(temoin, 65)
    if len(t) > max(50, 0.05 * len(temoin)):
        blanc = np.median(t, 0)
        p = clairs(plat, 70)
        if blanc[0] >= blanc[1] >= blanc[2] and blanc[2] < 0.97 * blanc[0] and len(p) > 50:
            neutre = np.percentile(p[:, 2] / p[:, 0], 97)
            force = np.clip(np.log(0.97 / neutre) / np.log(blanc[0] / blanc[2]), 0, 0.6)
            x *= np.clip((blanc.mean() / blanc) ** force, 0.85, 1.22)
    s = 1.6 * tex.shape[0] / 2048
    gris = x @ np.float32([0.299, 0.587, 0.114])
    detail = gris - cv2.GaussianBlur(gris, (0, 0), s)
    return (x + 0.7 * np.clip(detail, -25, 25)[..., None]).clip(0, 255).astype(np.uint8)


def eclaircir(tex):
    """Relève l'exposition d'une prise de vue sombre, sans toucher aux teintes.

    Une photo déjà lumineuse reste telle quelle.
    """
    lum = tex.max(2)
    haut = np.percentile(lum[lum > 8], 97) if (lum > 8).any() else 255
    gain = float(np.clip(235 / haut, 1.0, 1.7))
    if gain < 1.03:
        return tex
    x = tex.astype(np.float32) * gain
    # au-dessus de 200, on comprime au lieu d'écrêter
    m = x.max(2, keepdims=True)
    doux = np.where(m > 200, 200 + 55 * (1 - np.exp(-(m - 200) / 55)), m)
    return (x * doux / np.maximum(m, 1e-3)).clip(0, 255).astype(np.uint8)


def ecrire_glb(chemin, v, n, f, uv, texture):
    import trimesh
    from trimesh.visual.material import PBRMaterial
    # JPEG relu tel quel : sinon trimesh l'enregistre en PNG, six fois plus lourd
    tampon = io.BytesIO()
    Image.fromarray(texture).save(tampon, "JPEG", quality=86, optimize=True)
    image = Image.open(tampon)
    uv = np.c_[uv[:, 0], 1 - uv[:, 1]]  # trimesh compte V depuis le bas
    mat = PBRMaterial(baseColorTexture=image, metallicFactor=0.0,
                      roughnessFactor=0.9, doubleSided=True)
    m = trimesh.Trimesh(v, f, vertex_normals=n, process=False,
                        visual=trimesh.visual.TextureVisuals(uv=uv, material=mat))
    chemin.write_bytes(trimesh.Scene(m).export(file_type="glb"))


def reconstruire(photos, sortie, largeur_cm, travail, args):
    debut = time.time()
    temps = {}

    def chrono(nom, t0):
        temps[nom] = round(time.time() - t0, 1)

    t = time.time()
    dire("tri", 0)
    dossier, nettete, recues = preparer(photos, travail, args.cote_photo)
    chrono("tri", t)

    t = time.time()
    dire("poses", 0)
    rec, reliees, gardees, decor = poses(dossier, travail)
    vues = []
    for im in sorted((rec.images[i] for i in rec.reg_image_ids()), key=lambda i: i.name):
        T = im.cam_from_world() if callable(im.cam_from_world) else im.cam_from_world
        R, tr = T.rotation.matrix(), np.array(T.translation)
        img = cv2.imread(str(travail / "plat" / "images" / im.name))
        vues.append({"nom": im.name, "image": img, "R": R, "t": tr, "centre": -R.T @ tr,
                     "K": rec.cameras[im.camera_id].calibration_matrix(),
                     "nettete": nettete.get(im.name, 1.0)})
    chrono("poses", t)

    tourne = decor is not None
    centre, rayon, n, o = cadrer_tournant(rec, vues) if tourne else cadrer(rec, vues)
    # tout passer dans le repère de la table : Y vers le haut, 0 sur la table
    Q = repere_table(n)
    pied = centre - n * ((centre - o) @ n)
    for v in vues:
        v["t"] = v["t"] + v["R"] @ pied
        v["R"] = v["R"] @ Q.T
        v["centre"] = -v["R"].T @ v["t"]
    centre = Q @ (centre - pied)
    if centre[1] < 0:
        centre[1] = 0.0
    if tourne:
        for v in vues:
            v["libre"] = zone_libre(v, decor[v["nom"]], rayon / 1.12)

    t = time.time()
    dire("relief", 0)
    pts, nrm, qui = profondeurs(vues, centre, rayon, args.cote_relief, lambda x: dire("relief", x))
    chrono("relief", t)
    if len(pts) < 5000:
        raise Echec("Trop peu de relief retrouvé. Le plat est sans doute trop brillant ou trop "
                    "sombre : essayez une lumière douce, près d'une fenêtre.")

    t = time.time()
    dire("surface", 0)
    bord = None
    if tourne:
        from assiette import trouver_bord
        rb, hb, net = trouver_bord(vues, rayon / 1.12)
        bord = (rb, hb) if net > 1.3 else (rayon / 1.12, 0.0)
    else:
        # assiette posée sur la table : même soin du bord, si elle est ronde
        from assiette import assiette_ronde
        rond = assiette_ronde(pts, rayon)
        if rond:
            x, z, rb, hb = rond
            c = np.array([x, 0, z])
            pts = pts - c
            for vue in vues:
                vue["t"], vue["centre"] = vue["t"] + vue["R"] @ c, vue["centre"] - c
            d = np.hypot(pts[:, 0], pts[:, 2]) / rb
            # la table qu'on aperçoit sous le bord n'est pas l'assiette
            ok = pts[:, 1] > np.clip((d - 0.6) / 0.4, 0, 1) * 0.75 * hb - 0.02 * rb * (d < 0.6)
            pts, nrm, qui = pts[ok], nrm[ok], qui[ok]
            bord = (rb, hb)
    v, nv, f, nuage, filmees = surface(pts, nrm, qui, rayon, args.triangles, bord, finesse=args.finesse)
    chrono("surface", t)

    t = time.time()
    dire("couleurs", 0)
    from texture import finesse, texturer
    px, taille = finesse(v, f[:filmees], vues)
    orig, f2, uv, tex, couvert = texturer(v, nv, f, filmees, vues, args.texture or taille,
                                          lambda x: dire("couleurs", x))
    chrono("couleurs", t)

    # Échelle réelle. L'assiette ronde donne son diamètre, même si des frites dépassent ;
    # sinon on prend la plus grande largeur au sol.
    angles = np.radians(np.arange(0, 180, 5))
    proj = v[:, [0, 2]] @ np.stack([np.cos(angles), np.sin(angles)])
    largeur = np.ptp(proj, axis=0).max()
    if bord:
        largeur = 2 * 0.985 * bord[0]
    e = largeur_cm / 100 / largeur
    milieu = np.array([(v[:, 0].min() + v[:, 0].max()) / 2, v[:, 1].min(),
                       (v[:, 2].min() + v[:, 2].max()) / 2])
    final = (v - milieu) * e
    rgb = cv2.cvtColor(tex, cv2.COLOR_BGR2RGB)
    dessus = np.unique(f2[:filmees])
    i = np.clip((uv[dessus] * len(rgb)).astype(int), 0, len(rgb) - 1)
    plat = temoin = rgb[i[:, 1], i[:, 0]]
    if bord:
        d = np.hypot(v[orig[dessus], 0], v[orig[dessus], 2])
        temoin = plat[(d > 0.78 * bord[0]) & (d < 0.96 * bord[0])]
    rgb = eclaircir(equilibrer(rgb, temoin, plat))
    ecrire_glb(sortie / "plat.glb", final[orig], nv[orig], f2, uv, rgb)
    from apercu import rendre
    rendre(sortie / "apercu.webp", final[orig], f2, uv, rgb)
    dim = np.ptp(final, axis=0) * 100
    bilan = {
        "assiette_tournee": tourne, "photos_recues": recues, "photos_nettes": gardees, "photos_reliees": reliees,
        "points": int(nuage), "triangles": int(len(f2)), "surface_vue": round(couvert, 3),
        "cote_image": max(vues[0]["image"].shape), "pixels_par_cm": round(px / e / 100, 1), "texture": tex.shape[0],
        "dimensions_cm": [round(float(x), 1) for x in dim],
        "poids_octets": (sortie / "plat.glb").stat().st_size,
        "duree_s": round(time.time() - debut, 1), "temps_s": temps,
    }
    (sortie / "bilan.json").write_text(json.dumps(bilan, ensure_ascii=False, indent=1))
    dire("fini", 1)
    return bilan


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    p.add_argument("--photos", required=True)
    p.add_argument("--sortie", required=True)
    p.add_argument("--largeur-cm", type=float, required=True, help="largeur réelle du plat")
    p.add_argument("--cote-photo", type=int, default=COTE_COULEURS)
    p.add_argument("--cote-relief", type=int, default=800)
    p.add_argument("--triangles", type=int, default=60000)
    p.add_argument("--finesse", type=int, default=8, help="profondeur du maillage : 9 est deux fois plus fin que 8")
    p.add_argument("--texture", type=int, default=0, help="côté de la texture (0 : selon la finesse des images)")
    p.add_argument("--garder", help="garder les fichiers intermédiaires dans ce dossier")
    a = p.parse_args()
    sortie = Path(a.sortie)
    sortie.mkdir(parents=True, exist_ok=True)
    travail = Path(a.garder or tempfile.mkdtemp(prefix="plat-"))
    travail.mkdir(parents=True, exist_ok=True)
    try:
        reconstruire(Path(a.photos), sortie, a.largeur_cm, travail, a)
    except Echec as err:
        print(json.dumps({"erreur": str(err)}, ensure_ascii=False), flush=True)
        return 2
    finally:
        if not a.garder:
            shutil.rmtree(travail, ignore_errors=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
