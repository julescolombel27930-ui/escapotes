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


def hauteur_bord(pts, bord, ou):
    """Hauteur du bord de l'assiette à l'aplomb des points `ou`, assiette penchée comprise."""
    d = np.hypot(pts[:, 0], pts[:, 2]) / bord
    q = pts[(d > 0.92) & (d < 0.98)]
    if len(q) < 60:
        return np.full(len(ou), np.inf)
    A = np.c_[q[:, 0], q[:, 2], np.ones(len(q))]
    garde = np.abs(q[:, 1] - np.median(q[:, 1])) < 0.08 * bord
    for _ in range(4):
        plan = np.linalg.lstsq(A[garde], q[garde, 1], rcond=None)[0]
        reste = q[:, 1] - A @ plan
        garde = np.abs(reste) < max(2 * np.median(np.abs(reste)), 0.005 * bord)
    return np.c_[ou[:, 0], ou[:, 2], np.ones(len(ou))] @ plan


def debris(v, f, plan, bord):
    """Sommets dressés sur le bord sans tenir au plat : des bouts de décor, pas une frite.

    Un aliment qui déborde vient de l'intérieur de l'assiette. Ce qui reste cantonné au
    bord extérieur a été filmé derrière elle.
    """
    import open3d as o3d
    hors = np.zeros(len(v), bool)
    dresse = v[:, 1] > plan + 0.03 * bord
    f = f[dresse[f].any(1)]
    if not len(f):
        return hors
    m = o3d.geometry.TriangleMesh(o3d.utility.Vector3dVector(v), o3d.utility.Vector3iVector(f))
    lab = np.asarray(m.cluster_connected_triangles()[0])
    d = np.where(dresse, np.hypot(v[:, 0], v[:, 2]) / bord, np.nan)[f]
    for k in np.unique(lab):
        q = d[lab == k]
        if np.nanmin(q) > 0.85 and np.nanmax(q) > 0.95:
            hors[f[lab == k]] = True
    return hors & dresse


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
    ep = 0.02 * bord
    haut = np.interp(0.985, x, h)
    # elle commence juste sous la lèvre, sans la toucher : seul le dessus dessine le bord.
    # Puis elle rentre vite, pour une tranche fine comme celle d'une vraie assiette.
    prof = [(0.980, haut - 0.006 * bord), (0.970, haut - ep)]
    prof += [(q, np.interp(q, x, h) - ep) for q in (0.91, 0.84, 0.76, 0.68, 0.62)]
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
