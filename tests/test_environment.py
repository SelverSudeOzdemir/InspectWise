import cv2
import numpy as np
import seaborn
from PIL import Image
from scipy.optimize import milp
from skimage.feature import local_binary_pattern


def test_native_image_stack():
    pixels = np.arange(64, dtype=np.uint8).reshape(8, 8)
    ok, encoded = cv2.imencode(".png", pixels)
    assert ok
    decoded = cv2.imdecode(encoded, cv2.IMREAD_GRAYSCALE)
    np.testing.assert_array_equal(Image.fromarray(decoded), pixels)
    assert local_binary_pattern(decoded, 8, 1).shape == pixels.shape
    assert len(seaborn.color_palette(n_colors=6)) == 6


def test_scipy_integer_solver():
    result = milp(c=[1.0], integrality=[1], bounds=(0.5, 2.0))
    assert result.success
    np.testing.assert_allclose(result.x, [1.0])
