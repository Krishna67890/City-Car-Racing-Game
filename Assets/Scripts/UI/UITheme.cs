using TMPro;
using UnityEngine;

/// <summary>Shared colours and fonts so every screen looks consistent.</summary>
public static class UITheme
{
    // Surfaces
    public static readonly Color Backdrop   = new Color(0.02f, 0.03f, 0.05f, 0.78f);
    public static readonly Color Panel      = new Color(0.04f, 0.06f, 0.09f, 0.86f);
    public static readonly Color PanelLight = new Color(0.09f, 0.12f, 0.17f, 0.92f);
    public static readonly Color Track      = new Color(1f, 1f, 1f, 0.10f);
    public static readonly Color Border     = new Color(1f, 1f, 1f, 0.14f);

    // Brand
    public static readonly Color Accent     = new Color(1.00f, 0.42f, 0.10f, 1f);   // racing orange
    public static readonly Color AccentSoft = new Color(1.00f, 0.55f, 0.25f, 1f);
    public static readonly Color AccentDeep = new Color(0.78f, 0.27f, 0.05f, 1f);
    public static readonly Color Cyan       = new Color(0.10f, 0.78f, 1.00f, 1f);
    public static readonly Color Gold       = new Color(1.00f, 0.80f, 0.20f, 1f);
    public static readonly Color Good       = new Color(0.30f, 0.88f, 0.45f, 1f);
    public static readonly Color Danger     = new Color(0.95f, 0.28f, 0.28f, 1f);

    // Text
    public static readonly Color TextPrimary = new Color(0.96f, 0.98f, 1.00f, 1f);
    public static readonly Color TextMuted   = new Color(0.62f, 0.69f, 0.78f, 1f);

    // Timings
    public const float ScreenIn  = 0.30f;
    public const float ScreenOut = 0.18f;

    private static TMP_FontAsset display;
    private static TMP_FontAsset body;

    /// <summary>Sci-fi display font (titles, big numbers). Falls back to the body font.</summary>
    public static TMP_FontAsset DisplayFont
    {
        get
        {
            if (display == null) display = Resources.Load<TMP_FontAsset>("UI/SpaceAge SDF");
            return display != null ? display : BodyFont;
        }
    }

    public static TMP_FontAsset BodyFont
    {
        get
        {
            if (body == null) body = TMP_Settings.defaultFontAsset;
            return body;
        }
    }

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void ResetStatics() { display = null; body = null; }

    public static Color WithAlpha(Color c, float a) { c.a = a; return c; }
}
