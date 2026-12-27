"""Finitions propres à une assiette filmée en train de tourner."""

import cv2
import numpy as np


def trouver_bord(vues, rayon):
    """Rayon et hauteur du bord d'une assiette ronde, avec une note de netteté.

    Sur l'assiette, un point garde sa couleur d'une image à l'autre puisqu'il
    tourne avec elle. Sur la table, le même point « vu de l'assiette » change
    sans arrêt. Le bord est là où cette constance s'effondre. Le bord étant un
    peu relevé, on cherche aussi la hauteur qui donne la marche la plus nette.
    """
    rs = np.linspace(0.80, 1.22, 85) * rayon
    a = np.linspace(0, 2 * np.pi, 120, endpoint=False)
    gris = []
    for v in vues[:: max(1, len(vues) // 36)]:
        g = cv2.cvtColor(v["image"].clip(0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY)
        gris.append((v, cv2.GaussianBlur(g.astype(np.float32), (0, 0), max(g.shape) / 700)))
    meilleur = (rayon, 0.0, 0.0)
    for h in np.arange(-0.04, 0.17, 0.02) * rayon:
        X = np.stack([np.outer(rs, np.cos(a)), np.full((len(rs), len(a)), h),
                      np.outer(rs, np.sin(a))], -1)
        ech = []
        for v, g in gris:
            q = X @ v["R"].T + v["t"]
            x = (q[..., 0] / q[..., 2] * v["K"][0, 0] + v["K"][0, 2]).astype(np.float32)
            y = (q[..., 1] / q[..., 2] * v["K"][1, 1] + v["K"][1, 2]).astype(np.float32)
            ech.append(cv2.remap(g, x, y, cv2.INTER_LINEAR, borderValue=float("nan")))
        ech = np.stack(ech)
        with np.errstate(all="ignore"):
            ecart = np.nanmedian(np.nanmedian(np.abs(ech - np.nanmedian(ech, 0)), 0), 1)
        ecart = np.nan_to_num(ecart, nan=float(np.nanmax(ecart)))
        for i in range(12, len(rs) - 8):
            avant, apres = ecart[i - 12:i].mean(), ecart[i + 1:i + 7].mean()
            nettete = apres / (avant + 2.0)
            if nettete > meilleur[2]:
                meilleur = (float(rs[i]), float(h), float(nettete))
    return meilleur


def dessous(pts, bord, couleur=(222, 226, 230)):
    """Sous-face plausible : elle suit le creux de l'assiette, un peu plus bas.

    Elle n'a pas été filmée. Elle évite seulement de voir à travers le plat.
    """
    r = np.hypot(pts[:, 0], pts[:, 2]) / bord
    n = 24
    hauteurs = np.full(n, np.nan)
    for k in range(n):
        q = pts[(r >= k / n) & (r < (k + 1) / n), 1]
        if len(q) > 50:
            hauteurs[k] = np.percentile(q, 4)
    x = (np.arange(n) + 0.5) / n
    ok = np.isfinite(hauteurs)
    if ok.sum() < 5:
        hauteurs, ok = np.zeros(n), np.ones(n, bool)
    h = np.interp(x, x[ok], hauteurs[ok])
    # sous le plat dressé on ne voit pas le fond : il est au plus aussi haut que le bord du creux
    h = np.minimum(h, np.minimum.accumulate(h[::-1])[::-1])
    h = np.convolve(np.pad(h, 2, "edge"), np.ones(5) / 5, "valid")
    ep = 0.035 * bord
    prof = [(0.985, np.interp(0.985, x, h))] + [(q, np.interp(q, x, h) - ep) for q in
                                                (0.95, 0.88, 0.8, 0.7, 0.62)]
    fond = min(p[1] for p in prof) - 0.02 * bord
    prof += [(0.58, fond), (0.0, fond)]
    m = 96
    a = np.linspace(0, 2 * np.pi, m, endpoint=False)
    v = np.concatenate([np.stack([q * bord * np.cos(a), np.full(m, y), q * bord * np.sin(a)], 1)
                        for q, y in prof])
    f = []
    for i in range(len(prof) - 1):
        for j in range(m):
            p, q = i * m + j, i * m + (j + 1) % m
            f += [[p, q, p + m], [q, q + m, p + m]]
    return v, np.array(f, np.int64)
