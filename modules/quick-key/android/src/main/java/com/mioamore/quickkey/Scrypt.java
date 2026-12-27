package com.mioamore.quickkey;

import java.security.GeneralSecurityException;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * scrypt, RFC 7914: turns a password into a key, slowly and with a lot of memory, so that guessing
 * passwords is expensive. The same sums as the JavaScript version in src/data/crypto.ts, bit for bit.
 * JavaScript on a phone needs ten seconds for them, this needs a blink.
 *
 * Plain Java on purpose: scripts/check-scrypt.sh runs it on any computer against the official values.
 */
public final class Scrypt {
  private Scrypt() {}

  public static byte[] derive(byte[] password, byte[] salt, int n, int r, int p, int length) throws GeneralSecurityException {
    if (n < 2 || (n & (n - 1)) != 0) throw new IllegalArgumentException("n has to be a power of two");
    if (r < 1 || p < 1 || length < 1) throw new IllegalArgumentException("r, p and length have to be positive");
    Mac mac = Mac.getInstance("HmacSHA256");
    // Keys are filled up with zeros anyway, so one zero stands for an empty password, which Java does not take.
    mac.init(new SecretKeySpec(password.length == 0 ? new byte[1] : password, "HmacSHA256"));
    byte[] blocks = stretch(mac, salt, p * 128 * r);
    int[] v = new int[32 * r * n];
    int[] x = new int[32 * r];
    int[] y = new int[32 * r];
    for (int i = 0; i < p; i++) mix(blocks, i * 128 * r, r, n, v, x, y);
    return stretch(mac, blocks, length);
  }

  /** PBKDF2 with a single round, which is all that scrypt asks for. */
  private static byte[] stretch(Mac mac, byte[] salt, int length) {
    byte[] out = new byte[length];
    for (int at = 0, i = 1; at < length; i++) {
      mac.update(salt);
      mac.update(new byte[] {(byte) (i >>> 24), (byte) (i >>> 16), (byte) (i >>> 8), (byte) i});
      byte[] t = mac.doFinal();
      int part = Math.min(t.length, length - at);
      System.arraycopy(t, 0, out, at, part);
      at += part;
    }
    return out;
  }

  private static void mix(byte[] b, int start, int r, int n, int[] v, int[] x, int[] y) {
    int words = 32 * r;
    for (int i = 0, o = start; i < words; i++, o += 4) x[i] = (b[o] & 255) | (b[o + 1] & 255) << 8 | (b[o + 2] & 255) << 16 | (b[o + 3] & 255) << 24;
    for (int i = 0; i < n; i++) {
      System.arraycopy(x, 0, v, i * words, words);
      turn(x, y, r);
    }
    for (int i = 0; i < n; i++) {
      int from = (x[words - 16] & (n - 1)) * words;
      for (int k = 0; k < words; k++) x[k] ^= v[from + k];
      turn(x, y, r);
    }
    for (int i = 0, o = start; i < words; i++, o += 4) {
      b[o] = (byte) x[i];
      b[o + 1] = (byte) (x[i] >>> 8);
      b[o + 2] = (byte) (x[i] >>> 16);
      b[o + 3] = (byte) (x[i] >>> 24);
    }
  }

  /** Salsa20/8 over all 2r blocks in a chain. The even ones end up in front, the odd ones behind. */
  private static void turn(int[] b, int[] y, int r) {
    int last = 32 * r - 16;
    int a0 = b[last], a1 = b[last + 1], a2 = b[last + 2], a3 = b[last + 3], a4 = b[last + 4], a5 = b[last + 5], a6 = b[last + 6], a7 = b[last + 7];
    int a8 = b[last + 8], a9 = b[last + 9], a10 = b[last + 10], a11 = b[last + 11], a12 = b[last + 12], a13 = b[last + 13], a14 = b[last + 14], a15 = b[last + 15];
    for (int i = 0; i < 2 * r; i++) {
      int o = i * 16;
      a0 ^= b[o]; a1 ^= b[o + 1]; a2 ^= b[o + 2]; a3 ^= b[o + 3]; a4 ^= b[o + 4]; a5 ^= b[o + 5]; a6 ^= b[o + 6]; a7 ^= b[o + 7];
      a8 ^= b[o + 8]; a9 ^= b[o + 9]; a10 ^= b[o + 10]; a11 ^= b[o + 11]; a12 ^= b[o + 12]; a13 ^= b[o + 13]; a14 ^= b[o + 14]; a15 ^= b[o + 15];
      int x0 = a0, x1 = a1, x2 = a2, x3 = a3, x4 = a4, x5 = a5, x6 = a6, x7 = a7, x8 = a8, x9 = a9, x10 = a10, x11 = a11, x12 = a12, x13 = a13, x14 = a14, x15 = a15;
      for (int round = 0; round < 4; round++) {
        x4 ^= Integer.rotateLeft(x0 + x12, 7);   x8 ^= Integer.rotateLeft(x4 + x0, 9);    x12 ^= Integer.rotateLeft(x8 + x4, 13);   x0 ^= Integer.rotateLeft(x12 + x8, 18);
        x9 ^= Integer.rotateLeft(x5 + x1, 7);    x13 ^= Integer.rotateLeft(x9 + x5, 9);   x1 ^= Integer.rotateLeft(x13 + x9, 13);   x5 ^= Integer.rotateLeft(x1 + x13, 18);
        x14 ^= Integer.rotateLeft(x10 + x6, 7);  x2 ^= Integer.rotateLeft(x14 + x10, 9);  x6 ^= Integer.rotateLeft(x2 + x14, 13);   x10 ^= Integer.rotateLeft(x6 + x2, 18);
        x3 ^= Integer.rotateLeft(x15 + x11, 7);  x7 ^= Integer.rotateLeft(x3 + x15, 9);   x11 ^= Integer.rotateLeft(x7 + x3, 13);   x15 ^= Integer.rotateLeft(x11 + x7, 18);
        x1 ^= Integer.rotateLeft(x0 + x3, 7);    x2 ^= Integer.rotateLeft(x1 + x0, 9);    x3 ^= Integer.rotateLeft(x2 + x1, 13);    x0 ^= Integer.rotateLeft(x3 + x2, 18);
        x6 ^= Integer.rotateLeft(x5 + x4, 7);    x7 ^= Integer.rotateLeft(x6 + x5, 9);    x4 ^= Integer.rotateLeft(x7 + x6, 13);    x5 ^= Integer.rotateLeft(x4 + x7, 18);
        x11 ^= Integer.rotateLeft(x10 + x9, 7);  x8 ^= Integer.rotateLeft(x11 + x10, 9);  x9 ^= Integer.rotateLeft(x8 + x11, 13);   x10 ^= Integer.rotateLeft(x9 + x8, 18);
        x12 ^= Integer.rotateLeft(x15 + x14, 7); x13 ^= Integer.rotateLeft(x12 + x15, 9); x14 ^= Integer.rotateLeft(x13 + x12, 13); x15 ^= Integer.rotateLeft(x14 + x13, 18);
      }
      a0 += x0; a1 += x1; a2 += x2; a3 += x3; a4 += x4; a5 += x5; a6 += x6; a7 += x7; a8 += x8; a9 += x9; a10 += x10; a11 += x11; a12 += x12; a13 += x13; a14 += x14; a15 += x15;
      int to = ((i & 1) * r + (i >> 1)) * 16;
      y[to] = a0; y[to + 1] = a1; y[to + 2] = a2; y[to + 3] = a3; y[to + 4] = a4; y[to + 5] = a5; y[to + 6] = a6; y[to + 7] = a7;
      y[to + 8] = a8; y[to + 9] = a9; y[to + 10] = a10; y[to + 11] = a11; y[to + 12] = a12; y[to + 13] = a13; y[to + 14] = a14; y[to + 15] = a15;
    }
    System.arraycopy(y, 0, b, 0, 32 * r);
  }
}
