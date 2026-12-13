import sys
from pathlib import Path
import unittest
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from evaluate_vigil import cfg, simulate, observe
from vigil import monitor, confirmation, correlation


class VigilTests(unittest.TestCase):
    def test_persistence(self):
        self.assertIsNone(confirmation(np.r_[np.ones(9), np.nan, np.ones(9)], .5))
        self.assertIsNone(confirmation(np.full(10, .5), .5))
        self.assertEqual(confirmation(np.r_[0, np.ones(10)], .5), 10)

    def test_unknown(self):
        t = np.arange(50, dtype=float)
        self.assertTrue(np.isnan(correlation(t, np.ones(50), 8)).all())
        self.assertTrue(np.isnan(monitor(t*0, t, t, 15, 8)[2]).all())
        x = np.sin(t)
        x[20] = np.nan
        upper = monitor(t, x, np.cos(t), 15, 8)[2]
        self.assertTrue(np.isnan(upper[20:28]).all())
        self.assertTrue(np.isfinite(upper[28]))
        x[1] = np.nan
        self.assertTrue(np.isnan(monitor(t, x, t, 15, 8)[2]).all())

    def test_reference_and_causality(self):
        data = simulate(cfg.representative_seed, cfg, True)
        actual = observe(data)
        for series, key in zip(actual, ['raw_corr','residual_corr','upper_bound']):
            np.testing.assert_allclose(series[500:], data[key][500:], atol=1e-10)
        self.assertTrue(np.isnan(actual[2][:500]).all())
        self.assertEqual(confirmation(actual[2], .4583263915291806), 993)
        data['channel_1'][1100:] += 100
        data.pop('latent_common')
        data.pop('coupling_gain')
        np.testing.assert_allclose(observe(data)[2][:1100], actual[2][:1100])


if __name__ == '__main__':
    unittest.main()
