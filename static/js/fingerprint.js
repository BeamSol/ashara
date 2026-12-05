/* Image fingerprint in the browser. Owner: E5. Twin of app/fingerprint.py.
   EXIF-rotate, exact area average of RGB down to 17x16 (rounded like Pillow),
   greyscale with ITU-R 601 weights, compare each pixel with its right neighbour,
   256 bits -> 64 hex. The image never leaves this function. */
(function (root) {
  var W = 17, H = 16;

  // weights[i] = list of [srcIndex, weight] for output i, exact fractional coverage
  function boxWeights(src, dst) {
    var scale = src / dst, out = [];
    for (var i = 0; i < dst; i++) {
      var a = i * scale, b = (i + 1) * scale, w = [];
      for (var s = Math.floor(a); s < Math.ceil(b); s++) {
        var cover = Math.min(b, s + 1) - Math.max(a, s);
        if (cover > 0) w.push([s, cover / scale]);
      }
      out.push(w);
    }
    return out;
  }

  function fromImageData(img) {
    var w = img.width, h = img.height, d = img.data;
    var wx = boxWeights(w, W), wy = boxWeights(h, H);
    // horizontal pass: h rows x W cols x 3 channels
    var tmp = new Float64Array(h * W * 3);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < W; x++) {
        var r = 0, g = 0, b = 0;
        wx[x].forEach(function (p) { var o = (y * w + p[0]) * 4; r += d[o] * p[1]; g += d[o + 1] * p[1]; b += d[o + 2] * p[1]; });
        var t = (y * W + x) * 3; tmp[t] = r; tmp[t + 1] = g; tmp[t + 2] = b;
      }
    }
    var grey = new Float64Array(W * H);
    for (var yy = 0; yy < H; yy++) {
      for (var xx = 0; xx < W; xx++) {
        var R = 0, G = 0, B = 0;
        wy[yy].forEach(function (p) { var t2 = (p[0] * W + xx) * 3; R += tmp[t2] * p[1]; G += tmp[t2 + 1] * p[1]; B += tmp[t2 + 2] * p[1]; });
        R = Math.min(255, Math.round(R)); G = Math.min(255, Math.round(G)); B = Math.min(255, Math.round(B));
        grey[yy * W + xx] = 0.299 * R + 0.587 * G + 0.114 * B;
      }
    }
    var hex = "", nib = 0, n = 0;
    for (var ry = 0; ry < H; ry++) {
      for (var rx = 0; rx < 16; rx++) {
        nib = (nib << 1) | (grey[ry * W + rx] > grey[ry * W + rx + 1] ? 1 : 0);
        if (++n % 4 === 0) { hex += nib.toString(16); nib = 0; }
      }
    }
    return hex;
  }

  var MAX_PIXELS = 16000000;   // canvas limit on some phones

  async function fingerprintBlob(blob) {
    var bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
    var w = bmp.width, h = bmp.height, k = Math.min(1, Math.sqrt(MAX_PIXELS / (w * h)));
    w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(bmp, 0, 0, w, h);
    if (bmp.close) bmp.close();
    var code = fromImageData(ctx.getImageData(0, 0, w, h));
    c.width = c.height = 0;   // drop the pixels
    return code;
  }

  function distance(a, b) {
    var n = 0;
    for (var i = 0; i < a.length; i++) {
      var x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
      while (x) { n += x & 1; x >>= 1; }
    }
    return n;
  }

  root.GashaFingerprint = { fingerprintBlob: fingerprintBlob, fromImageData: fromImageData, distance: distance };
})(this);
