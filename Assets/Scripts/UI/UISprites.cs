using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// Runtime UI sprites (rounded rects, circles, arrows, glow) cached on demand.
/// </summary>
public static class UISprites
{
    private static readonly Dictionary<int, Sprite> rounded = new Dictionary<int, Sprite>();
    private static Sprite circle, glow, triRight, triLeft, gradientDown;

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void ResetStatics()
    {
        rounded.Clear();
        circle = glow = triRight = triLeft = gradientDown = null;
    }

    /// <summary>9-sliced rounded rectangle with the given corner radius (in reference pixels).</summary>
    public static Sprite Rounded(int radius)
    {
        radius = Mathf.Max(2, radius);
        if (rounded.TryGetValue(radius, out Sprite cached) && cached != null) return cached;

        int size = radius * 2 + 4;
        var tex = NewTexture(size, size);
        var px = new Color32[size * size];
        float half = size * 0.5f;
        for (int y = 0; y < size; y++)
        {
            for (int x = 0; x < size; x++)
            {
                float dx = Mathf.Max(Mathf.Abs(x + 0.5f - half) - (half - radius), 0f);
                float dy = Mathf.Max(Mathf.Abs(y + 0.5f - half) - (half - radius), 0f);
                float dist = Mathf.Sqrt(dx * dx + dy * dy) - radius;
                px[y * size + x] = new Color32(255, 255, 255, (byte)(Mathf.Clamp01(0.5f - dist) * 255f));
            }
        }
        tex.SetPixels32(px);
        tex.Apply(false, true);
        float b = radius + 2;
        Sprite s = Sprite.Create(tex, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f), 100f, 0,
                                 SpriteMeshType.FullRect, new Vector4(b, b, b, b));
        s.name = "UI_Rounded_" + radius;
        rounded[radius] = s;
        return s;
    }

    public static Sprite Circle
    {
        get
        {
            if (circle == null)
            {
                const int size = 128;
                var tex = NewTexture(size, size);
                var px = new Color32[size * size];
                float c = size * 0.5f;
                for (int y = 0; y < size; y++)
                    for (int x = 0; x < size; x++)
                    {
                        float d = Vector2.Distance(new Vector2(x + 0.5f, y + 0.5f), new Vector2(c, c)) - (c - 1.5f);
                        px[y * size + x] = new Color32(255, 255, 255, (byte)(Mathf.Clamp01(0.5f - d) * 255f));
                    }
                tex.SetPixels32(px); tex.Apply(false, true);
                circle = Sprite.Create(tex, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f), 100f);
                circle.name = "UI_Circle";
            }
            return circle;
        }
    }

    /// <summary>Soft radial glow, white with alpha falling off to the edge.</summary>
    public static Sprite Glow
    {
        get
        {
            if (glow == null)
            {
                const int size = 128;
                var tex = NewTexture(size, size);
                var px = new Color32[size * size];
                float c = size * 0.5f;
                for (int y = 0; y < size; y++)
                    for (int x = 0; x < size; x++)
                    {
                        float d = Vector2.Distance(new Vector2(x + 0.5f, y + 0.5f), new Vector2(c, c)) / c;
                        float a = Mathf.Pow(Mathf.Clamp01(1f - d), 2.2f);
                        px[y * size + x] = new Color32(255, 255, 255, (byte)(a * 255f));
                    }
                tex.SetPixels32(px); tex.Apply(false, true);
                glow = Sprite.Create(tex, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f), 100f);
                glow.name = "UI_Glow";
            }
            return glow;
        }
    }

    public static Sprite TriangleRight => triRight != null ? triRight : (triRight = MakeTriangle(false));
    public static Sprite TriangleLeft => triLeft != null ? triLeft : (triLeft = MakeTriangle(true));

    /// <summary>Vertical gradient: opaque at the bottom, transparent at the top (for shading panels).</summary>
    public static Sprite GradientUp
    {
        get
        {
            if (gradientDown == null)
            {
                const int h = 64;
                var tex = NewTexture(4, h);
                for (int y = 0; y < h; y++)
                {
                    float a = 1f - y / (float)(h - 1);
                    for (int x = 0; x < 4; x++) tex.SetPixel(x, y, new Color(1f, 1f, 1f, a * a));
                }
                tex.Apply(false, true);
                gradientDown = Sprite.Create(tex, new Rect(0, 0, 4, h), new Vector2(0.5f, 0.5f), 100f);
                gradientDown.name = "UI_GradientUp";
            }
            return gradientDown;
        }
    }

    private static Sprite MakeTriangle(bool left)
    {
        const int size = 128;
        var tex = NewTexture(size, size);
        var px = new Color32[size * size];
        // Triangle pointing right: (30,16) (30,112) (104,64). Mirrored for left.
        Vector2 a = new Vector2(left ? size - 30 : 30, 16);
        Vector2 b = new Vector2(left ? size - 30 : 30, 112);
        Vector2 c = new Vector2(left ? size - 104 : 104, 64);
        for (int y = 0; y < size; y++)
            for (int x = 0; x < size; x++)
            {
                Vector2 p = new Vector2(x + 0.5f, y + 0.5f);
                float d = Mathf.Min(EdgeDist(p, a, b, c), Mathf.Min(EdgeDist(p, b, c, a), EdgeDist(p, c, a, b)));
                px[y * size + x] = new Color32(255, 255, 255, (byte)(Mathf.Clamp01(d + 0.5f) * 255f));
            }
        tex.SetPixels32(px); tex.Apply(false, true);
        Sprite s = Sprite.Create(tex, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f), 100f);
        s.name = left ? "UI_TriangleLeft" : "UI_TriangleRight";
        return s;
    }

    // Signed distance of p to the edge e0->e1, positive on the side where 'inside' lies.
    private static float EdgeDist(Vector2 p, Vector2 e0, Vector2 e1, Vector2 inside)
    {
        Vector2 e = e1 - e0;
        Vector2 n = new Vector2(-e.y, e.x).normalized;
        if (Vector2.Dot(n, inside - e0) < 0f) n = -n;
        return Vector2.Dot(p - e0, n);
    }

    private static Texture2D NewTexture(int w, int h)
    {
        var t = new Texture2D(w, h, TextureFormat.RGBA32, false)
        {
            wrapMode = TextureWrapMode.Clamp,
            filterMode = FilterMode.Bilinear,
            hideFlags = HideFlags.HideAndDontSave
        };
        return t;
    }
}
