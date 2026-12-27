"""Vignette du plat, détourée sur fond transparent, rendue sans carte graphique."""

import math

import cv2
import numpy as np
import open3d as o3d
from PIL import Image

from texture import prelever


def rendre(chemin, sommets, faces, uv, texture, cote=800, theta=25, phi=58, champ=30):
    """Même angle que la fiche 3D, pour passer de l'image au modèle sans saut."""
    S = 2  # lissage : deux fois plus fin, puis réduit
    n = cote * S
    th, ph = math.radians(theta), math.radians(phi)
    d = np.array([math.sin(th) * math.sin(ph), math.cos(ph), math.cos(th) * math.sin(ph)])
    droite = np.array([math.cos(th), 0, -math.sin(th)])
    haut = np.cross(d, droite)
    milieu = (sommets.max(0) + sommets.min(0)) / 2
    x, y = (sommets - milieu) @ droite, (sommets - milieu) @ haut
    milieu = milieu + droite * (x.max() + x.min()) / 2 + haut * (y.max() + y.min()) / 2
    demi = max(np.ptp(x), np.ptp(y)) / 2 * 1.06
    recul = demi / math.tan(math.radians(champ / 2)) + np.abs((sommets - milieu) @ d).max()
    demi = (recul) * math.tan(math.radians(champ / 2))
    oeil = milieu + d * recul
    v, u = np.mgrid[0:n, 0:n]
    a, b = (u + 0.5) / n * 2 - 1, 1 - (v + 0.5) / n * 2
    dirs = (-d * recul + (a[..., None] * droite + b[..., None] * haut) * demi).astype(np.float32)
    scene = o3d.t.geometry.RaycastingScene()
    scene.add_triangles(o3d.core.Tensor(sommets.astype(np.float32)),
                        o3d.core.Tensor(faces.astype(np.uint32)))
    rayons = np.concatenate([np.broadcast_to(oeil.astype(np.float32), dirs.shape), dirs], -1)
    r = scene.cast_rays(o3d.core.Tensor(rayons))
    t = r["t_hit"].numpy()
    touche = np.isfinite(t)
    f = faces[r["primitive_ids"].numpy()[touche].astype(np.int64)]
    w = r["primitive_uvs"].numpy()[touche]
    q = (1 - w.sum(1))[:, None] * uv[f[:, 0]] + w[:, :1] * uv[f[:, 1]] + w[:, 1:] * uv[f[:, 2]]
    T = texture.shape[0]
    p = q * T - 0.5
    coul = prelever(texture, p[:, 0], p[:, 1])
    # ombre posée au sol : l'empreinte du pied, plus un voile sous tout le plat
    sol = sommets[:, 1].min()
    G, larg = 256, np.abs(sommets[:, [0, 2]] - milieu[[0, 2]]).max() * 1.6
    emp = np.zeros((G, G), np.uint8)
    g = ((sommets[:, [0, 2]] - milieu[[0, 2]]) / larg * 0.5 + 0.5) * G
    pied = np.zeros_like(emp)
    creux = sommets[faces, 1].min(1) < sol + 0.12 * np.ptp(sommets[:, 1])
    pas = max(1, len(faces) // 30000)
    for tri, bas in zip(g[faces[::pas]], creux[::pas]):
        cv2.fillConvexPoly(emp, tri.astype(np.int32), 255)
        if bas:
            cv2.fillConvexPoly(pied, tri.astype(np.int32), 255)
    emp, pied = (cv2.morphologyEx(x, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)).astype(np.float32)
                 / 255 for x in (emp, pied))
    ombre = 0.35 * cv2.GaussianBlur(emp, (0, 0), 12) + 0.75 * cv2.GaussianBlur(pied, (0, 0), 6)
    tz = (sol - oeil[1]) / np.minimum(dirs[..., 1], -1e-6)
    pos = oeil + dirs * tz[..., None]
    gx = (((pos[..., 0] - milieu[0]) / larg * 0.5 + 0.5) * G).astype(np.float32)
    gz = (((pos[..., 2] - milieu[2]) / larg * 0.5 + 0.5) * G).astype(np.float32)
    alpha = cv2.remap(ombre, gx, gz, cv2.INTER_LINEAR, borderValue=0) * 0.38 * 255
    img = np.zeros((n, n, 4), np.float32)
    img[..., 3] = np.where(touche, 255, alpha)
    img[touche, :3] = coul
    # réduction en alpha prémultiplié, sinon le contour se borde de noir
    img[..., :3] *= img[..., 3:] / 255
    img = cv2.resize(img, (cote, cote), interpolation=cv2.INTER_AREA)
    img[..., :3] /= np.maximum(img[..., 3:] / 255, 1e-3)
    Image.fromarray(img.clip(0, 255).round().astype(np.uint8)).save(chemin, "WEBP", quality=86, method=5)
