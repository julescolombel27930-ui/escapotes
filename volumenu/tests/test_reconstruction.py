"""python -m unittest tests/test_reconstruction.py   (moins d'une minute)

Des scènes fabriquées dont on connaît la réponse exacte : table, assiette ronde,
appareil qui tourne ou assiette qui tourne.
"""
import json
import math
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import cv2
import numpy as np

RECON = Path(__file__).resolve().parent.parent / "reconstruction"
sys.path.insert(0, str(RECON))

import assiette  # noqa: E402
import profondeur  # noqa: E402
import reconstruire as rc  # noqa: E402
import texture  # noqa: E402
import video  # noqa: E402

K = np.array([[500.0, 0, 240], [0, 500, 180], [0, 0, 1]])


def motif(graine, n=700):
    rng = np.random.default_rng(graine)
    im = np.zeros((n, n), np.float32)
    for e in (6, 14, 40):
        im += cv2.resize(rng.random((n // e, n // e)).astype(np.float32), (n, n), interpolation=cv2.INTER_CUBIC)
    return (cv2.normalize(im, None, 0, 1, cv2.NORM_MINMAX) * 200 + 25).astype(np.float32)


def camera(az, el, d=4.0):
    a, e = math.radians(az), math.radians(el)
    c = d * np.array([math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e)])
    z = -c / np.linalg.norm(c)
    x = np.cross(z, [0, 1, 0]); x /= np.linalg.norm(x)
    R = np.stack([x, np.cross(z, x), z])
    return {"R": R, "t": -R @ c, "centre": c, "K": K, "nettete": 1.0}


def photo(vue, table, plat, angle=0.0, rayon=1.0):
    """Plan y=0 : un disque texturé (tourné de `angle`) posé sur une table texturée."""
    v, u = np.mgrid[0:360, 0:480]
    d = np.stack([(u - 240) / 500, (v - 180) / 500, np.ones(u.shape)], -1) @ vue["R"]
    p = vue["centre"] - d * (vue["centre"][1] / d[..., 1])[..., None]
    c, s = math.cos(angle), math.sin(angle)
    def lire(tex, x, z, ech):
        n = tex.shape[0]
        return cv2.remap(tex, ((x / ech + .5) * n).astype(np.float32), ((z / ech + .5) * n).astype(np.float32),
                         cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    x, z = p[..., 0], p[..., 2]
    sur = np.hypot(x, z) < rayon
    im = np.where(sur, lire(plat, c * x + s * z, -s * x + c * z, 2.2), lire(table, x, z, 6))
    return np.repeat(im[..., None], 3, 2).astype(np.float32)


class Geometrie(unittest.TestCase):
    def test_table_retrouvee_malgre_le_plat_et_le_bruit(self):
        rng = np.random.default_rng(1)
        n = np.array([0.1, 0.98, -0.15]); n /= np.linalg.norm(n)
        a = np.cross(n, [1, 0, 0]); a /= np.linalg.norm(a); b = np.cross(n, a)
        table = rng.uniform(-1, 1, (800, 1)) * a + rng.uniform(-1, 1, (800, 1)) * b + rng.normal(0, .003, (800, 1)) * n
        plat = rng.uniform(-.3, .3, (400, 3)) + .35 * n
        m, o = rc.plan_table(np.r_[table, plat], np.array([0, 1.0, 0]), 0.012)
        self.assertLess(math.degrees(math.acos(min(1, m @ n))), 0.5)
        self.assertLess(abs(o @ n), 0.01)

    def test_repere_vertical(self):
        n = np.array([.3, .9, .2]); n /= np.linalg.norm(n)
        Q = rc.repere_table(n)
        np.testing.assert_allclose(Q @ n, [0, 1, 0], atol=1e-9)
        np.testing.assert_allclose(Q @ Q.T, np.eye(3), atol=1e-9)
        self.assertAlmostEqual(np.linalg.det(Q), 1)

    def test_profondeur_exacte_sur_un_plan(self):
        t, p = motif(1), motif(2)
        vues = [camera(a, 50) for a in (0, 10, -10, 18)]
        g = [np.ascontiguousarray(photo(v, t, p)[..., 0] / 255) for v in vues]
        r, iK = vues[0], np.linalg.inv(K)
        wmin, wmax = rc.bornes(K, g[0].shape, r["t"], 1.3)
        A = np.array([K @ v["R"] @ r["R"].T @ iK for v in vues[1:]], np.float32)
        b = np.array([K @ (v["t"] - v["R"] @ r["R"].T @ r["t"]) for v in vues[1:]], np.float32)
        w, gx, gy = (np.zeros_like(g[0]) for _ in range(3))
        c = profondeur.patchmatch(g[0], K, iK, np.stack(g[1:]), np.array([[360, 480]] * 3), A, b, wmin, wmax, w, gx, gy, 5, .5)
        v, u = np.mgrid[0:360, 0:480]
        d = np.stack([(u - 240) / 500, (v - 180) / 500, np.ones(u.shape)], -1) @ r["R"]
        vrai = -r["centre"][1] / d[..., 1]
        ok = (wmax > 0) & (c < .3)
        self.assertGreater(ok.sum(), 0.6 * (wmax > 0).sum())
        self.assertLess(np.median(np.abs(1 / w[ok] - vrai[ok]) / vrai[ok]), 0.002)


class AssietteQuiTourne(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.t, cls.p = motif(3), motif(4)

    def ecrire(self, dossier, tourne):
        rng = np.random.default_rng(0)
        for i in range(30):
            v = camera(rng.normal(0, .4) if tourne else i * 12, 55 + rng.normal(0, .3))
            cv2.imwrite(str(dossier / f"{i:02d}.png"), photo(v, self.t, self.p, math.radians(12 * i) if tourne else 0))
        return sorted(dossier.glob("*.png"))

    def test_distingue_les_deux_facons_de_filmer(self):
        for tourne in (True, False):
            with self.subTest(tourne=tourne), tempfile.TemporaryDirectory() as d:
                masques, part = video.decor_immobile(self.ecrire(Path(d), tourne))
                self.assertEqual(part > 0.18, tourne, part)
                if tourne:
                    h, l = masques[5].shape
                    self.assertLess(masques[5][int(h * .45):int(h * .55), int(l * .45):int(l * .55)].mean(), .1, "le plat reste visible")

    def test_bord_a_un_pour_cent(self):
        vues = []
        for i in range(36):
            v = camera(10 * i, 60)
            v["image"] = photo(camera(0, 60), self.t, self.p, math.radians(-10 * i), rayon=0.95)
            vues.append(v)
        # vu de l'assiette, c'est l'appareil qui tourne : même image, pose tournée
        r, h, net = assiette.trouver_bord(vues, 1.0)
        self.assertAlmostEqual(r, .95, delta=.02)
        self.assertGreater(net, 1.3)

    def test_sous_face_fermee_et_plus_basse(self):
        a, r = np.random.default_rng(0).random((2, 9000)); a *= 2 * np.pi; r = np.sqrt(r)
        pts = np.stack([r * np.cos(a), np.where(r > .7, (r - .7) * .3, 0), r * np.sin(a)], 1)
        v, f = assiette.dessous(pts, 1.0)
        self.assertLess(v[:, 1].min(), -.03); self.assertLess(f.max(), len(v))
        n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
        self.assertLess(n[:, 1].sum(), 0, "tournée vers le bas")

    def test_debris_du_bord_sans_toucher_a_la_frite(self):
        n = 121
        x, z = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n)); d = np.hypot(x, z)
        y = 0.05 * x + 0.1                                    # assiette un peu penchée
        decor = (abs(z) < .06) & (x > .90)                    # posé sur le bord seulement
        frite = (abs(x) < .06) & (z > .30)                    # part du centre et dépasse
        v = np.stack([x, y + .2 * (decor | frite), z], -1).reshape(-1, 3)
        i = np.arange(n * n).reshape(n, n); a, b, c, e = i[:-1, :-1], i[:-1, 1:], i[1:, :-1], i[1:, 1:]
        f = np.concatenate([np.stack([a, c, b], -1).reshape(-1, 3), np.stack([b, c, e], -1).reshape(-1, 3)])
        plat = (~(decor | frite) & (d < 1)).ravel()
        plan = assiette.hauteur_bord(v[plat], 1.0, v)
        self.assertLess(np.abs(plan - y.ravel()).max(), .003, "inclinaison retrouvée")
        k = assiette.debris(v, f, plan, 1.0)
        self.assertTrue(k[decor.ravel()].all()); self.assertFalse(k[frite.ravel()].any())

    def test_assiette_ronde_malgre_un_verre(self):
        g = np.random.default_rng(1)
        a, r = g.random(40000) * 2 * np.pi, .8 * np.sqrt(g.random(40000))
        assiette_ = np.c_[r * np.cos(a) + .1, .02 + .1 * (r / .8) ** 2, r * np.sin(a) - .05]
        table = np.c_[g.uniform(-1.5, 1.5, 9000), g.normal(0, .003, 9000), g.uniform(-1.5, 1.5, 9000)]
        verre = np.c_[g.uniform(.85, 1.0, 3000), g.uniform(0, .5, 3000), g.uniform(.3, .5, 3000)]
        x, z, rb, hb = assiette.assiette_ronde(np.r_[assiette_, table, verre], 1.0)
        self.assertAlmostEqual(x, .1, delta=.01); self.assertAlmostEqual(z, -.05, delta=.01)
        self.assertAlmostEqual(rb, .8, delta=.012); self.assertAlmostEqual(hb, .115, delta=.01)
        planche = np.c_[g.uniform(-.8, .8, 40000), np.full(40000, .06), g.uniform(-.4, .4, 40000)]
        self.assertIsNone(assiette.assiette_ronde(np.r_[planche, table], 1.0), "une planche n'est pas ronde")


class Fusion(unittest.TestCase):
    """Un fond plat à 3 m, filmé par neuf appareils ; cinq d'entre eux croient voir un lambeau devant."""
    def setUp(self):
        self.K = K = np.array([[200., 0, 79.5], [0, 200, 59.5], [0, 0, 1]])
        n = np.zeros((120, 160, 3), np.float32); n[..., 2] = -1
        self.vues, self.W = [], np.full((9, 120, 160), 1 / 3, np.float32)
        for i in range(9):
            a = i * 2 * np.pi / 8
            c = np.array([.3 * np.cos(a), .3 * np.sin(a), 0]) if i else np.zeros(3)
            self.vues.append({"R": np.eye(3), "t": -c, "centre": c, "K": K})
        self.cartes = [(None, np.zeros((120, 160), np.float32), n, K, np.linalg.inv(K))] * 9
        self.dims, self.Ks = np.array([[120, 160]] * 9, np.int32), [K] * 9

    def lambeau(self, dans):
        """Pose un carré de 20 cm à 2,8 m dans ces vues, là où chacune le verrait."""
        W = self.W.copy()
        for i in dans:
            x, y = self.K[:2, 2] - 200 * self.vues[i]["centre"][:2] / 2.8
            W[i, round(y - 7):round(y + 8), round(x - 7):round(x + 8)] = 1 / 2.8
        cartes = [(np.ascontiguousarray(w),) + c[1:] for w, c in zip(W, self.cartes)]
        pts, _, _ = rc.fusionner(self.vues, np.array([0, 0, 3.]), cartes, W, self.dims, self.Ks, lambda x: None)
        return (pts[:, 2] < 2.95).sum(), (pts[:, 2] > 2.95).sum()

    def test_un_lambeau_que_les_autres_vues_traversent_disparait(self):
        devant, fond = self.lambeau(range(5))
        self.assertLess(devant, 60, "sur 1125 : quatre vues voient le fond à travers"); self.assertGreater(fond, 1e5)

    def test_un_objet_que_presque_toutes_les_vues_montrent_reste(self):
        self.assertGreater(self.lambeau(range(8))[0], 1500, "sur 1800 : une seule vue le dément")


class Couleurs(unittest.TestCase):
    """Un carré plat et texturé, vu de face."""
    def setUp(self):
        g = np.random.default_rng(3).integers(0, 255, (40, 40, 3)).astype(np.uint8)
        self.tex = cv2.GaussianBlur(cv2.resize(g, (512, 512), interpolation=cv2.INTER_CUBIC), (0, 0), 2)
        self.v = np.array([[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]], float)
        self.f, self.uv = np.array([[0, 1, 2], [0, 2, 3]]), (self.v[:, :2] + 1) / 2
        K = np.array([[600., 0, 319.5], [0, 600, 239.5], [0, 0, 1]])
        self.vue = {"R": np.eye(3), "t": np.array([0, 0, 3.]), "centre": np.array([0, 0, -3.]), "K": K,
                    "image": np.full((480, 640, 3), 90, np.uint8)}

    def test_recalage_retrouve_un_decalage(self):
        import open3d as o3d
        scene = o3d.t.geometry.RaycastingScene()
        scene.add_triangles(o3d.core.Tensor(self.v.astype(np.float32)), o3d.core.Tensor(self.f.astype(np.uint32)))
        im, _, ok, _ = texture._vue_du_modele(scene, self.f, self.uv, self.tex, self.vue)
        self.assertGreater(ok.mean(), .3)
        self.vue["image"] = cv2.warpAffine(im, np.float32([[1, 0, 2.5], [0, 1, -1.5]]), (640, 480), borderMode=cv2.BORDER_REPLICATE)
        flux, _ = texture.recaler(scene, self.f, self.uv, self.tex, self.vue)
        np.testing.assert_allclose(np.median(flux[180:300, 260:380], (0, 1)), [2.5, -1.5], atol=.4)

    def test_texture_a_la_mesure_des_images(self):
        px, petite = texture.finesse(self.v, self.f, [self.vue])
        self.assertAlmostEqual(px, 200, delta=1); self.assertEqual(petite, 2048)
        nette = {**self.vue, "K": self.vue["K"] * 8}
        self.assertEqual(texture.finesse(self.v, self.f, [nette])[1], 4096)

    def test_dominante_des_ampoules(self):
        lumiere = np.array([1.0, .84, .70])                               # ampoules chaudes
        blanc, vert = np.array([210, 210, 210]), np.array([60, 130, 50])
        tex = np.zeros((256, 256, 3)); tex[:] = blanc * lumiere; tex[100:160, 100:160] = vert * lumiere
        tex = tex.astype(np.uint8)
        r = rc.equilibrer(tex, tex[:40, :40].reshape(-1, 3), tex.reshape(-1, 3))
        avant, apres = np.ptp(tex[10, 10].astype(int)), np.ptp(r[10, 10].astype(int))
        self.assertLess(apres, .6 * avant, "l'assiette blanchit"); self.assertGreater(apres, 0, "sans excès")
        self.assertEqual(int(r[130, 130].argmax()), 1, "le vert reste vert")
        neutre = np.full((64, 64, 3), 180, np.uint8)
        np.testing.assert_array_equal(rc.equilibrer(neutre, neutre.reshape(-1, 3), neutre.reshape(-1, 3)), neutre)

    def test_une_assiette_coloree_ne_deteint_pas(self):
        for nom, bord in (("assiette bleue", (120, 160, 175)), ("croûte de pizza", (225, 185, 125))):
            tex = np.zeros((256, 256, 3), np.uint8); tex[:] = bord
            tex[80:180, 80:180] = (236, 234, 228)                         # burrata, mozzarella
            r = rc.equilibrer(tex, tex[:40].reshape(-1, 3), tex.reshape(-1, 3))
            np.testing.assert_allclose(r[130, 130].astype(int), tex[130, 130], atol=4, err_msg=nom)


class Messages(unittest.TestCase):
    def test_trop_peu_de_photos_donne_un_message_clair(self):
        with tempfile.TemporaryDirectory() as d:
            cv2.imwrite(f"{d}/a.jpg", np.zeros((50, 50, 3), np.uint8))
            r = subprocess.run([sys.executable, str(RECON / "reconstruire.py"), "--photos", d, "--sortie", d + "/s", "--largeur-cm", "27"], capture_output=True, text=True)
        self.assertEqual(r.returncode, 2)
        self.assertIn("au moins 20", json.loads(r.stdout.splitlines()[-1])["erreur"])

    def test_video_illisible(self):
        with tempfile.TemporaryDirectory() as d:
            Path(d, "a.mp4").write_bytes(b"\0\0\0\x18ftypmp42" + b"x" * 999)
            r = subprocess.run([sys.executable, str(RECON / "reconstruire.py"), "--photos", d, "--sortie", d + "/s", "--largeur-cm", "27"], capture_output=True, text=True)
        self.assertEqual(r.returncode, 2, r.stderr[-500:])
        self.assertIn("illisible", json.loads(r.stdout.splitlines()[-1])["erreur"])


if __name__ == "__main__":
    unittest.main()
