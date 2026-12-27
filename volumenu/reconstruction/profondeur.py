"""Stéréo multi-vues dense sur processeur (PatchMatch), sans carte graphique.

Pour chaque photo on cherche, pixel par pixel, le petit plan de l'espace qui
rend la photo la plus ressemblante à ses voisines. Un plan est décrit par
l'inverse de sa profondeur, qui varie linéairement dans l'image :

    1/z(x, y) = w + gx * (x - px) + gy * (y - py)

La position d'un point dans la photo voisine s'écrit alors A·q + b/z(q), sans
avoir à recalculer d'homographie pour chaque hypothèse.
"""

import numpy as np
from numba import njit, prange

RAYON = 5        # demi-fenêtre de comparaison, en pixels
PAS = 2          # un pixel sur deux dans la fenêtre
N_ECH = 36       # ((2*5)//2 + 1) ** 2
GAMMA_COULEUR = 0.10
GAMMA_ESPACE = 5.0


@njit(fastmath=True)
def _prepare_patch(ref, px, py, dxs, dys, vals, poids):
    """Valeurs et poids de la fenêtre autour du pixel de référence."""
    centre = ref[py, px]
    somme_p = 0.0
    somme = 0.0
    somme2 = 0.0
    k = 0
    for j in range(-RAYON, RAYON + 1, PAS):
        for i in range(-RAYON, RAYON + 1, PAS):
            v = ref[py + j, px + i]
            dc = abs(v - centre)
            p = np.float32(np.exp(-dc / GAMMA_COULEUR
                                  - (i * i + j * j) / (2 * GAMMA_ESPACE ** 2)))
            dxs[k] = i
            dys[k] = j
            vals[k] = v
            poids[k] = p
            somme_p += p
            somme += p * v
            somme2 += p * v * v
            k += 1
    moy = somme / somme_p
    var = somme2 / somme_p - moy * moy
    return np.float32(1 / somme_p), np.float32(moy), np.float32(var)


@njit(fastmath=True, inline="always")
def _dans_image(A, b, s, x, y, iz, l, h):
    z = A[s, 2, 0] * x + A[s, 2, 1] * y + A[s, 2, 2] + b[s, 2] * iz
    if z <= 1e-6 or iz <= 0:
        return False
    u = (A[s, 0, 0] * x + A[s, 0, 1] * y + A[s, 0, 2] + b[s, 0] * iz) / z
    v = (A[s, 1, 0] * x + A[s, 1, 1] * y + A[s, 1, 2] + b[s, 1] * iz) / z
    return u >= 0.01 and v >= 0.01 and u < l - 1.01 and v < h - 1.01


@njit(fastmath=True, error_model="numpy", boundscheck=False)
def _cout(vals, poids, dxs, dys, inv_p, moy, var, px, py, w, gx, gy,
          srcs, tailles, A, b):
    """1 - NCC, moyenné sur les deux photos voisines les plus favorables."""
    c1 = np.float32(2.0)
    c2 = np.float32(2.0)
    pas_l = srcs.shape[2]
    pas_s = srcs.shape[1] * pas_l
    plat = srcs.ravel()
    fx, fy = np.float32(px), np.float32(py)
    r = np.float32(RAYON)
    # 1/z est linéaire : si les 4 coins tombent dans l'image, tout y tombe
    iz1, iz2 = w - r * gx - r * gy, w + r * gx - r * gy
    iz3, iz4 = w - r * gx + r * gy, w + r * gx + r * gy
    for s in range(srcs.shape[0]):
        h, l = tailles[s, 0], tailles[s, 1]
        if not (_dans_image(A, b, s, fx - r, fy - r, iz1, l, h)
                and _dans_image(A, b, s, fx + r, fy - r, iz2, l, h)
                and _dans_image(A, b, s, fx - r, fy + r, iz3, l, h)
                and _dans_image(A, b, s, fx + r, fy + r, iz4, l, h)):
            continue
        # numérateurs et dénominateur sont affines en (dx, dy)
        u0 = A[s, 0, 0] * fx + A[s, 0, 1] * fy + A[s, 0, 2] + b[s, 0] * w
        ux, uy = A[s, 0, 0] + b[s, 0] * gx, A[s, 0, 1] + b[s, 0] * gy
        v0 = A[s, 1, 0] * fx + A[s, 1, 1] * fy + A[s, 1, 2] + b[s, 1] * w
        vx, vy = A[s, 1, 0] + b[s, 1] * gx, A[s, 1, 1] + b[s, 1] * gy
        z0 = A[s, 2, 0] * fx + A[s, 2, 1] * fy + A[s, 2, 2] + b[s, 2] * w
        zx, zy = A[s, 2, 0] + b[s, 2] * gx, A[s, 2, 1] + b[s, 2] * gy
        base = s * pas_s
        sp = np.float32(0)
        ss = np.float32(0)
        srs = np.float32(0)
        for k in range(N_ECH):
            iz = np.float32(1) / (z0 + zx * dxs[k] + zy * dys[k])
            x = (u0 + ux * dxs[k] + uy * dys[k]) * iz
            y = (v0 + vx * dxs[k] + vy * dys[k]) * iz
            x0 = np.int32(x)
            y0 = np.int32(y)
            ax = x - np.float32(x0)
            ay = y - np.float32(y0)
            i = base + y0 * pas_l + x0
            haut = plat[i] + ax * (plat[i + 1] - plat[i])
            bas = plat[i + pas_l] + ax * (plat[i + pas_l + 1] - plat[i + pas_l])
            v = haut + ay * (bas - haut)
            pv = poids[k] * v
            sp += pv
            ss += pv * v
            srs += pv * vals[k]
        ms = sp * inv_p
        vs = ss * inv_p - ms * ms
        if var < 1e-6 or vs < 1e-6:
            c = np.float32(1.2)
        else:
            c = np.float32(1) - (srs * inv_p - ms * moy) / np.sqrt(var * vs)
        if c < c1:
            c1, c2 = c, c1
        elif c < c2:
            c2 = c
    return np.float32(0.5) * (c1 + c2)


@njit(fastmath=True)
def _pente(nx, ny, nz, px, py, w, iK):
    """Pentes de 1/z pour un plan de normale n passant par le pixel."""
    rx = iK[0, 0] * px + iK[0, 2]
    ry = iK[1, 1] * py + iK[1, 2]
    d = nx * rx + ny * ry + nz
    if d > -0.12:
        return 0.0, 0.0, False
    return w * nx * iK[0, 0] / d, w * ny * iK[1, 1] / d, True


@njit(fastmath=True)
def _normale(px, py, w, gx, gy, K):
    c = w - gx * px - gy * py
    nx = K[0, 0] * gx
    ny = K[1, 1] * gy
    nz = K[0, 2] * gx + K[1, 2] * gy + c
    n = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-20
    return -nx / n, -ny / n, -nz / n


@njit(parallel=True, fastmath=True, cache=True)
def patchmatch(ref, K, iK, srcs, tailles, A, b, wmin, wmax, W, GX, GY, iterations, amplitude):
    """Améliore W, GX, GY sur place et renvoie le coût de chaque pixel.

    W à 0 = pixel à initialiser au hasard. wmin/wmax : bornes de 1/z, 0 = ignoré.
    """
    H, L = ref.shape
    C = np.full((H, L), np.float32(2.0), np.float32)
    m = RAYON + 1
    vois = np.array([[-1, 0], [1, 0], [0, -1], [0, 1],
                     [-5, 0], [5, 0], [0, -5], [0, 5]])
    f32 = np.float32

    for y in prange(m, H - m):
        np.random.seed(y * 7919 + 13)
        dxs = np.empty(N_ECH, np.float32)
        dys = np.empty(N_ECH, np.float32)
        vals = np.empty(N_ECH, np.float32)
        poids = np.empty(N_ECH, np.float32)
        for x in range(m, L - m):
            if wmax[y, x] <= 0:
                continue
            ip, mo, va = _prepare_patch(ref, x, y, dxs, dys, vals, poids)
            if W[y, x] > 0:
                C[y, x] = _cout(vals, poids, dxs, dys, ip, mo, va, x, y, W[y, x],
                                GX[y, x], GY[y, x], srcs, tailles, A, b)
                continue
            for essai in range(3):
                w = wmin[y, x] + np.random.random() * (wmax[y, x] - wmin[y, x])
                nx = np.random.random() * 1.6 - 0.8
                ny = np.random.random() * 1.6 - 0.8
                nz = -np.sqrt(max(0.05, 1 - nx * nx - ny * ny))
                gx, gy, ok = _pente(nx, ny, nz, x, y, w, iK)
                c = _cout(vals, poids, dxs, dys, ip, mo, va, x, y, f32(w), f32(gx), f32(gy),
                          srcs, tailles, A, b)
                if c < C[y, x] or W[y, x] == 0:
                    C[y, x], W[y, x], GX[y, x], GY[y, x] = c, w, gx, gy

    for it in range(iterations):
        amp = amplitude * 0.5 ** it
        for couleur in range(2):
            for y in prange(m, H - m):
                np.random.seed(y * 104729 + it * 31 + couleur)
                dxs = np.empty(N_ECH, np.float32)
                dys = np.empty(N_ECH, np.float32)
                vals = np.empty(N_ECH, np.float32)
                poids = np.empty(N_ECH, np.float32)
                for x in range(m + (y + m + couleur) % 2, L - m, 2):
                    if wmax[y, x] <= 0:
                        continue
                    ip, mo, va = _prepare_patch(ref, x, y, dxs, dys, vals, poids)
                    bw, bx, by, bc = W[y, x], GX[y, x], GY[y, x], C[y, x]
                    # 1. essayer les plans des voisins
                    for k in range(8):
                        yy = y + vois[k, 0]
                        xx = x + vois[k, 1]
                        if yy < m or xx < m or yy >= H - m or xx >= L - m or W[yy, xx] <= 0:
                            continue
                        w = f32(W[yy, xx] + GX[yy, xx] * f32(x - xx) + GY[yy, xx] * f32(y - yy))
                        if w < wmin[y, x] or w > wmax[y, x]:
                            continue
                        c = _cout(vals, poids, dxs, dys, ip, mo, va, x, y, w,
                                  GX[yy, xx], GY[yy, xx], srcs, tailles, A, b)
                        if c < bc:
                            bw, bx, by, bc = w, GX[yy, xx], GY[yy, xx], c
                    # 2. affiner autour du meilleur
                    plage = (wmax[y, x] - wmin[y, x]) * 0.25
                    for k in range(3):
                        nx, ny, nz = _normale(x, y, bw, bx, by, K)
                        aw = amp if k == 0 else amp * 0.06
                        w = bw + (np.random.random() * 2 - 1) * plage * aw
                        if w < wmin[y, x] or w > wmax[y, x]:
                            continue
                        an = amp if k < 2 else amp * 0.2
                        nx += (np.random.random() * 2 - 1) * an
                        ny += (np.random.random() * 2 - 1) * an
                        nz += (np.random.random() * 2 - 1) * an
                        gx, gy, ok = _pente(nx, ny, nz, x, y, w, iK)
                        if not ok:
                            continue
                        c = _cout(vals, poids, dxs, dys, ip, mo, va, x, y, f32(w), f32(gx),
                                  f32(gy), srcs, tailles, A, b)
                        if c < bc:
                            bw, bx, by, bc = f32(w), f32(gx), f32(gy), c
                    W[y, x], GX[y, x], GY[y, x], C[y, x] = bw, bx, by, bc
    return C


@njit(parallel=True, fastmath=True, cache=True)
def coherence(W, C, K, iK, Ws, Ks, Rrel, trel, tailles, seuil_px, seuil_z, cout_max):
    """Compte, pour chaque pixel, les voisines qui voient la même surface."""
    H, L = W.shape
    n = Ws.shape[0]
    compte = np.zeros((H, L), np.int32)
    for y in prange(H):
        for x in range(L):
            w = W[y, x]
            if w <= 0 or C[y, x] > cout_max:
                continue
            z = 1.0 / w
            X = (iK[0, 0] * x + iK[0, 2]) * z
            Y = (iK[1, 1] * y + iK[1, 2]) * z
            for s in range(n):
                R = Rrel[s]
                t = trel[s]
                xs = R[0, 0] * X + R[0, 1] * Y + R[0, 2] * z + t[0]
                ys = R[1, 0] * X + R[1, 1] * Y + R[1, 2] * z + t[1]
                zs = R[2, 0] * X + R[2, 1] * Y + R[2, 2] * z + t[2]
                if zs <= 0:
                    continue
                Kv = Ks[s]
                u = Kv[0, 0] * xs / zs + Kv[0, 2]
                v = Kv[1, 1] * ys / zs + Kv[1, 2]
                ui = int(u + 0.5)
                vi = int(v + 0.5)
                if ui < 0 or vi < 0 or ui >= tailles[s, 1] or vi >= tailles[s, 0]:
                    continue
                wv = Ws[s, vi, ui]
                if wv <= 0:
                    continue
                zv = 1.0 / wv
                if abs(zv - zs) > seuil_z * zs:
                    continue
                # retour dans la photo de départ
                xb = (ui - Kv[0, 2]) / Kv[0, 0] * zv - t[0]
                yb = (vi - Kv[1, 2]) / Kv[1, 1] * zv - t[1]
                zb = zv - t[2]
                xr = R[0, 0] * xb + R[1, 0] * yb + R[2, 0] * zb
                yr = R[0, 1] * xb + R[1, 1] * yb + R[2, 1] * zb
                zr = R[0, 2] * xb + R[1, 2] * yb + R[2, 2] * zb
                if zr <= 0:
                    continue
                ex = K[0, 0] * xr / zr + K[0, 2] - x
                ey = K[1, 1] * yr / zr + K[1, 2] - y
                if ex * ex + ey * ey < seuil_px * seuil_px:
                    compte[y, x] += 1
    return compte


@njit(parallel=True, fastmath=True, cache=True)
def transparence(W, iK, Ws, Ks, Rrel, trel, tailles, marge):
    """Compte, pour chaque pixel, les photos qui voient une surface sûre derrière lui.

    Autour d'un plat, une assiette lisse n'offre aucun repère : elle hérite de la profondeur du
    bord voisin et laisse des lambeaux en l'air. Une autre photo voit à travers.
    """
    H, L = W.shape
    compte = np.zeros((H, L), np.int32)
    for y in prange(H):
        for x in range(L):
            if W[y, x] <= 0:
                continue
            z = 1.0 / W[y, x]
            X = (iK[0, 0] * x + iK[0, 2]) * z
            Y = (iK[1, 1] * y + iK[1, 2]) * z
            for s in range(Ws.shape[0]):
                R, t, Kv = Rrel[s], trel[s], Ks[s]
                zs = R[2, 0] * X + R[2, 1] * Y + R[2, 2] * z + t[2]
                if zs <= 0:
                    continue
                u = int(Kv[0, 0] * (R[0, 0] * X + R[0, 1] * Y + R[0, 2] * z + t[0]) / zs + Kv[0, 2] + 0.5)
                v = int(Kv[1, 1] * (R[1, 0] * X + R[1, 1] * Y + R[1, 2] * z + t[1]) / zs + Kv[1, 2] + 0.5)
                if u < 1 or v < 1 or u >= tailles[s, 1] - 1 or v >= tailles[s, 0] - 1:
                    continue
                # tout le voisinage doit être derrière : le contour d'un objet fin est à garder
                derriere = True
                for dy in range(-1, 2):
                    for dx in range(-1, 2):
                        wv = Ws[s, v + dy, u + dx]
                        if wv <= 0 or 1.0 / wv < zs * (1 + marge):
                            derriere = False
                if derriere:
                    compte[y, x] += 1
    return compte


def normales(W, GX, GY, K):
    """Normales (repère caméra, tournées vers la caméra) de tous les pixels."""
    H, L = W.shape
    ys, xs = np.mgrid[0:H, 0:L].astype(np.float32)
    c = W - GX * xs - GY * ys
    n = np.stack([K[0, 0] * GX, K[1, 1] * GY, K[0, 2] * GX + K[1, 2] * GY + c], -1)
    return -n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-20)
