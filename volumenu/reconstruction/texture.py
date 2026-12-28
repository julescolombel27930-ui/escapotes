"""Dépliage du maillage et projection des photos en une seule texture."""

import cv2
import numpy as np
import open3d as o3d
import xatlas
from numba import njit, prange


def prelever(image, x, y):
    """Couleurs interpolées en une liste de points, quelle que soit sa longueur."""
    n, L = len(x), 4096  # OpenCV refuse plus de 32 767 lignes
    h = -(-n // L)
    mx, my = np.zeros((2, h * L), np.float32)
    mx[:n], my[:n] = x, y
    r = cv2.remap(image, mx.reshape(h, L), my.reshape(h, L), cv2.INTER_LINEAR,
                  borderMode=cv2.BORDER_REPLICATE)
    return r.reshape(h * L, -1)[:n]


def deplier(sommets, faces, taille, filmees=None):
    if filmees is not None and filmees < len(faces):
        # la sous-face est unie : inutile de lui donner la moitié de la texture
        sommets = sommets.copy()
        sommets[np.unique(faces[filmees:])] *= 0.12
    atlas = xatlas.Atlas()
    atlas.add_mesh(sommets.astype(np.float32), faces.astype(np.uint32))
    carte = xatlas.ChartOptions()
    carte.max_iterations = 1
    pose = xatlas.PackOptions()
    pose.resolution = taille
    pose.padding = 4
    pose.bilinear = True
    atlas.generate(carte, pose)
    origine, f, uv = atlas[0]
    # xatlas peut créer plusieurs pages si la résolution demandée est trop juste
    if atlas.atlas_count > 1:
        atlas = xatlas.Atlas()
        atlas.add_mesh(sommets.astype(np.float32), faces.astype(np.uint32))
        pose.resolution = 0
        atlas.generate(carte, pose)
        origine, f, uv = atlas[0]
    return origine.astype(np.int64), f.astype(np.int64), uv.astype(np.float64)


def finesse(sommets, faces, vues):
    """Pixels d'image par unité de longueur sur le plat, et côté de texture qui les garde tous."""
    milieu = sommets.mean(0)
    px = np.percentile([v["K"][0, 0] / np.linalg.norm(v["centre"] - milieu) for v in vues], 75)
    a, b, c = (sommets[faces[:, k]] for k in range(3))
    aire = np.linalg.norm(np.cross(b - a, c - a), axis=1).sum() / 2
    besoin = np.sqrt(aire / 0.6) * px  # le dépliage remplit environ 60 % du carré
    return float(px), next((t for t in (2048, 3072) if t >= 0.85 * besoin), 4096)


@njit(parallel=True, fastmath=True, cache=True)
def _rasteriser(uv, f, T):
    """Pour chaque texel : numéro de face et coordonnées barycentriques."""
    face = np.full((T, T), -1, np.int32)
    b1 = np.zeros((T, T), np.float32)
    b2 = np.zeros((T, T), np.float32)
    for t in prange(f.shape[0]):
        x0, y0 = uv[f[t, 0], 0] * T - 0.5, uv[f[t, 0], 1] * T - 0.5
        x1, y1 = uv[f[t, 1], 0] * T - 0.5, uv[f[t, 1], 1] * T - 0.5
        x2, y2 = uv[f[t, 2], 0] * T - 0.5, uv[f[t, 2], 1] * T - 0.5
        aire = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(aire) < 1e-12:
            continue
        xa = max(0, int(np.floor(min(x0, x1, x2))) - 1)
        xb = min(T - 1, int(np.ceil(max(x0, x1, x2))) + 1)
        ya = max(0, int(np.floor(min(y0, y1, y2))) - 1)
        yb = min(T - 1, int(np.ceil(max(y0, y1, y2))) + 1)
        for y in range(ya, yb + 1):
            for x in range(xa, xb + 1):
                u = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / aire
                v = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / aire
                if u >= -1e-4 and v >= -1e-4 and u + v <= 1 + 1e-4:
                    face[y, x] = t
                    b1[y, x] = u
                    b2[y, x] = v
    return face, b1, b2


@njit(parallel=True, fastmath=True, cache=True)
def _projeter(P, F, B1, B2, f, poids, K, R, t, img, flou, cale, ec, net_c, net_p, bas_c, bas_p):
    """Ajoute une photo : le flou est moyenné, le détail vient de la meilleure vue."""
    H, L = img.shape[:2]
    for i in prange(P.shape[0]):
        a, b, c = f[F[i], 0], f[F[i], 1], f[F[i], 2]
        w = (1 - B1[i] - B2[i]) * poids[a] + B1[i] * poids[b] + B2[i] * poids[c]
        if w < 0.02:
            continue
        x = R[0, 0] * P[i, 0] + R[0, 1] * P[i, 1] + R[0, 2] * P[i, 2] + t[0]
        y = R[1, 0] * P[i, 0] + R[1, 1] * P[i, 1] + R[1, 2] * P[i, 2] + t[1]
        z = R[2, 0] * P[i, 0] + R[2, 1] * P[i, 1] + R[2, 2] * P[i, 2] + t[2]
        if z <= 0:
            continue
        u = K[0, 0] * x / z + K[0, 2]
        v = K[1, 1] * y / z + K[1, 2]
        gx, gy = int(u * ec + 0.5), int(v * ec + 0.5)
        if 0 <= gx < cale.shape[1] and 0 <= gy < cale.shape[0]:
            u += cale[gy, gx, 0]
            v += cale[gy, gx, 1]
        if not (u >= 1 and v >= 1 and u < L - 2 and v < H - 2):
            continue
        x0, y0 = int(u), int(v)
        ax, ay = u - x0, v - y0
        w2 = w * w
        w16 = w2 ** 4
        bas_p[i] += w2
        net_p[i] += w16
        for k in range(3):
            n = ((img[y0, x0, k] * (1 - ax) + img[y0, x0 + 1, k] * ax) * (1 - ay)
                 + (img[y0 + 1, x0, k] * (1 - ax) + img[y0 + 1, x0 + 1, k] * ax) * ay)
            g = ((flou[y0, x0, k] * (1 - ax) + flou[y0, x0 + 1, k] * ax) * (1 - ay)
                 + (flou[y0 + 1, x0, k] * (1 - ax) + flou[y0 + 1, x0 + 1, k] * ax) * ay)
            bas_c[i, k] += w2 * g
            net_c[i, k] += w16 * (n - g)


def visibilite(sommets, normales, faces, vues):
    """Poids de chaque photo pour chaque sommet : angle, distance, occultation."""
    scene = o3d.t.geometry.RaycastingScene()
    scene.add_triangles(o3d.core.Tensor(sommets.astype(np.float32)),
                        o3d.core.Tensor(faces.astype(np.uint32)))
    diag = np.linalg.norm(sommets.max(0) - sommets.min(0))
    depart = (sommets + normales * diag * 1e-3).astype(np.float32)
    # moyenne sur les voisins, pour des transitions douces entre photos
    aretes = np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]])
    aretes = np.concatenate([aretes, aretes[:, ::-1]])
    degre = np.bincount(aretes[:, 0], minlength=len(sommets)) + 1.0
    centres = np.array([v["centre"] for v in vues])
    dref = np.median(np.linalg.norm(centres - sommets.mean(0), axis=1))
    for vue in vues:
        d = vue["centre"] - sommets
        dist = np.linalg.norm(d, axis=1)
        d = d / dist[:, None]
        cos = np.einsum("ij,ij->i", d, normales)
        w = np.zeros(len(sommets))
        ok = np.where(cos > 0.1)[0]
        rayons = np.concatenate([depart[ok], d[ok].astype(np.float32)], 1)
        cache = scene.test_occlusions(o3d.core.Tensor(rayons), tnear=0.0,
                                      tfar=float(dist.max())).numpy()
        w[ok[~cache]] = cos[ok[~cache]]
        # au ras d'une occultation, on se méfie : le minimum du voisinage d'abord
        mini = w.copy()
        np.minimum.at(mini, aretes[:, 0], w[aretes[:, 1]])
        for _ in range(3):
            mini = (mini + np.bincount(aretes[:, 0], mini[aretes[:, 1]], len(sommets))) / degre
        yield vue, mini * min(1.25, dref / np.median(dist)) * vue["nettete"]


def _echantillonner(sommets, vue):
    """Couleur (floutée) de chaque sommet dans une photo."""
    q = sommets @ vue["R"].T + vue["t"]
    u = q[:, 0] / q[:, 2] * vue["K"][0, 0] + vue["K"][0, 2]
    v = q[:, 1] / q[:, 2] * vue["K"][1, 1] + vue["K"][1, 2]
    doux = cv2.GaussianBlur(vue["image"].astype(np.float32), (0, 0), max(vue["image"].shape) / 400)
    return prelever(doux, u, v)


def ecarter_intrus(sommets, vues, poids, tolerance=26.0):
    """Baisse le poids des photos qui contredisent les autres : doigt, reflet, passant."""
    couleurs = np.stack([_echantillonner(sommets, v) for v in vues], 1)  # sommets x photos x 3
    w = np.stack(poids, 1)
    mediane = np.zeros((len(sommets), 3), np.float32)
    for c in range(3):
        ordre = np.argsort(couleurs[:, :, c], 1)
        cumul = np.cumsum(np.take_along_axis(w, ordre, 1), 1)
        k = np.argmax(cumul >= cumul[:, -1:] * 0.5, 1)
        mediane[:, c] = np.take_along_axis(couleurs[:, :, c],
                                           np.take_along_axis(ordre, k[:, None], 1), 1)[:, 0]
    ecart = np.linalg.norm(couleurs - mediane[:, None], axis=2)
    poids = [w[:, i] * np.maximum(np.exp(-(ecart[:, i] / tolerance) ** 2), 0.03)
             for i in range(len(vues))]
    return poids, mediane, w.sum(1) > 0.05


def etendre(faces, couleur, connue):
    """Les creux jamais filmés prennent la couleur de leurs voisins sur le plat."""
    a = np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]])
    a = np.concatenate([a, a[:, ::-1]])
    c, ok, n = couleur.astype(np.float64).copy(), connue.astype(np.float64), len(couleur)
    c[~connue] = 0
    for _ in range(80):
        p = np.bincount(a[:, 0], ok[a[:, 1]], n)
        s = np.stack([np.bincount(a[:, 0], ok[a[:, 1]] * c[a[:, 1], k], n) for k in range(3)], 1)
        maj = ~connue & (p > 0)
        c[maj] = s[maj] / p[maj, None]
        ok[maj] = 1
    return c, ok > 0


def _vue_du_modele(scene, f, uv, tex, vue, cote=960):
    """Le modèle texturé, vu de la place de l'appareil. Hors du modèle : la photo elle-même."""
    H, L = vue["image"].shape[:2]
    e = min(1.0, cote / max(H, L))
    h, l = round(H * e), round(L * e)
    photo = cv2.resize(vue["image"], (l, h), interpolation=cv2.INTER_AREA).astype(np.uint8)
    y, x = np.mgrid[0:h, 0:l].astype(np.float32)
    K = vue["K"]
    d = np.stack([((x + 0.5) / e - 0.5 - K[0, 2]) / K[0, 0],
                  ((y + 0.5) / e - 0.5 - K[1, 2]) / K[1, 1], np.ones_like(x)], -1) @ vue["R"]
    rayons = np.concatenate([np.broadcast_to(vue["centre"], d.shape), d], -1).astype(np.float32)
    r = scene.cast_rays(o3d.core.Tensor(rayons))
    t, b = r["primitive_ids"].numpy(), r["primitive_uvs"].numpy()
    ok = t < len(f)
    g = f[np.where(ok, t, 0)]
    q = uv[g[..., 0]] * (1 - b.sum(-1))[..., None] + uv[g[..., 1]] * b[..., :1] + uv[g[..., 2]] * b[..., 1:]
    T = tex.shape[0]
    im = cv2.remap(tex, (q[..., 0] * T - 0.5).astype(np.float32),
                   (q[..., 1] * T - 0.5).astype(np.float32), cv2.INTER_LINEAR)
    im[~ok] = photo[~ok]
    return im, photo, ok, e


def recaler(scene, f, uv, tex, vue):
    """Petit décalage, en pixels, qui remet chaque photo exactement sur le modèle.

    Quelques pixels d'écart entre les photos suffisent à baver. Le relief et les poses ne sont
    jamais parfaits : on mesure ce qui reste et on le compense.
    """
    im, photo, ok, e = _vue_du_modele(scene, f, uv, tex, vue)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    dis.setUseMeanNormalization(True)
    gris = [cv2.cvtColor(z, cv2.COLOR_BGR2GRAY) for z in (im, photo)]
    flux = dis.calc(gris[0], gris[1], None)
    borne = 0.012 * max(photo.shape)
    n = np.linalg.norm(flux, axis=2)
    m = (ok & (n < borne)).astype(np.float32)
    s = max(photo.shape) / 250
    poids = cv2.GaussianBlur(m, (0, 0), s)
    flux = cv2.GaussianBlur(flux * m[..., None], (0, 0), s) / np.maximum(poids, 1e-3)[..., None]
    flux[poids < 0.05] = 0
    return (flux / e).astype(np.float32), e


def _composer(vues, poids, cales, P, F, B1, B2, f, origine, avance):
    n = len(P)
    net_c, bas_c, net_p, bas_p = np.zeros((n, 3)), np.zeros((n, 3)), np.zeros(n), np.zeros(n)
    for i, (vue, w) in enumerate(zip(vues, poids)):
        img = vue["image"].astype(np.float32)
        flou = cv2.GaussianBlur(img, (0, 0), max(img.shape) / 150)
        cale, e = cales[i] if cales else (np.zeros((1, 1, 2), np.float32), 0.0)
        _projeter(P, F, B1, B2, f, w[origine], vue["K"], vue["R"], vue["t"],
                  img, flou, cale, e, net_c, net_p, bas_c, bas_p)
        avance((i + 1) / len(vues))
    return net_c, net_p, bas_c, bas_p


def texturer(sommets, normales, faces, filmees, vues, taille, avance=lambda x: None):
    """filmees : nombre de faces issues des images ; les suivantes (sous-face) sont unies.
    vues : liste de dicts {image (BGR), K, R, t, centre, nettete}."""
    origine, f, uv = deplier(sommets, faces, taille, filmees)
    poids = [w for _, w in visibilite(sommets, normales, faces, vues)]
    poids, mediane, connue = ecarter_intrus(sommets, vues, poids)
    fond, _ = etendre(faces[:filmees], mediane, connue)
    commun = (sommets, faces, filmees, vues, origine, f, uv, poids, mediane, connue, fond)
    # premier jet, pour savoir de combien chaque photo est à côté, puis la vraie texture
    tex, _ = _une_texture(*commun, min(taille, 2048), None, lambda x: avance(0.25 * x))
    scene = o3d.t.geometry.RaycastingScene()
    scene.add_triangles(o3d.core.Tensor(sommets[origine].astype(np.float32)),
                        o3d.core.Tensor(f.astype(np.uint32)))
    cales = []
    for i, vue in enumerate(vues):
        cales.append(recaler(scene, f, uv, tex, vue))
        avance(0.25 + 0.4 * (i + 1) / len(vues))
    tex, part = _une_texture(*commun, taille, cales, lambda x: avance(0.65 + 0.35 * x))
    return origine, f, uv, tex, part


def _une_texture(sommets, faces, filmees, vues, origine, f, uv, poids, mediane, connue, fond,
                 taille, cales, avance):
    face, b1, b2 = _rasteriser(uv, f, taille)
    plein = face >= 0
    F, B1, B2 = face[plein], b1[plein], b2[plein]
    p3 = sommets[origine]
    P = ((1 - B1 - B2)[:, None] * p3[f[F, 0]] + B1[:, None] * p3[f[F, 1]]
         + B2[:, None] * p3[f[F, 2]]).astype(np.float64)
    net_c, net_p, bas_c, bas_p = _composer(vues, poids, cales, P, F, B1, B2, f, origine, avance)
    vu = bas_p > 1e-3
    fond = fond[origine]
    couleur = ((1 - B1 - B2)[:, None] * fond[f[F, 0]] + B1[:, None] * fond[f[F, 1]]
               + B2[:, None] * fond[f[F, 2]])
    couleur[vu] = bas_c[vu] / bas_p[vu, None]
    detail = vu & (net_p > 1e-12)
    couleur[detail] += net_c[detail] / net_p[detail, None]
    uni = F >= filmees
    if uni.any():
        # teinte claire de l'assiette, assombrie comme peut l'être un dessous
        clair = mediane[connue]
        lum = clair.sum(1)
        couleur[uni] = np.median(clair[lum > np.percentile(lum, 85)], 0) * 0.7
    tex = np.zeros((taille, taille, 3), np.uint8)
    masque = np.zeros((taille, taille), np.uint8)
    tex[plein] = np.clip(couleur, 0, 255).astype(np.uint8)
    masque[plein] = 255
    # on déborde autour des îlots pour éviter les lisérés au rendu
    tex = _boucher(tex, masque)
    return tex, float(vu[~uni].mean())


def _boucher(tex, masque):
    """Remplissage pyramidal des texels vides."""
    pyr = [(tex.astype(np.float32) * (masque[..., None] > 0), (masque > 0).astype(np.float32))]
    while min(pyr[-1][1].shape) > 2:
        c, m = pyr[-1]
        h, l = m.shape
        c2 = cv2.resize(c, (l // 2, h // 2), interpolation=cv2.INTER_AREA)
        m2 = cv2.resize(m, (l // 2, h // 2), interpolation=cv2.INTER_AREA)
        pyr.append((c2, m2))
    c, m = pyr[-1]
    plein = c / np.maximum(m, 1e-6)[..., None]
    for c, m in reversed(pyr[:-1]):
        haut = cv2.resize(plein, (m.shape[1], m.shape[0]), interpolation=cv2.INTER_LINEAR)
        propre = c / np.maximum(m, 1e-6)[..., None]
        a = np.minimum(m * 1.0, 1)[..., None]
        plein = propre * a + haut * (1 - a)
    return np.clip(plein, 0, 255).astype(np.uint8)
