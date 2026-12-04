using System;
using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

/// <summary>
/// Reusable uGUI builders (canvas, text, buttons, sliders, stat bars). Everything is built from code so the
/// whole UI stays consistent and is easy to reuse in later phases (player selection, results, profile...).
/// </summary>
public static class UIFactory
{
    // Core UI helpers

    public static Canvas CreateCanvas(string name, int sortingOrder)
    {
        var go = new GameObject(name, typeof(RectTransform), typeof(Canvas), typeof(CanvasScaler), typeof(GraphicRaycaster));
        var canvas = go.GetComponent<Canvas>();
        canvas.renderMode = RenderMode.ScreenSpaceOverlay;
        canvas.sortingOrder = sortingOrder;

        var scaler = go.GetComponent<CanvasScaler>();
        scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
        scaler.referenceResolution = new Vector2(1920f, 1080f);
        scaler.screenMatchMode = CanvasScaler.ScreenMatchMode.MatchWidthOrHeight;
        scaler.matchWidthOrHeight = 0.5f;   // balanced for 16:9, 16:10, 21:9 and portrait-ish windows
        return canvas;
    }

    public static void EnsureEventSystem()
    {
        if (EventSystem.current != null) return;
        var es = new GameObject("EventSystem", typeof(EventSystem), typeof(StandaloneInputModule));
        es.transform.SetAsLastSibling();
    }

    public static RectTransform NewRect(Transform parent, string name)
    {
        var go = new GameObject(name, typeof(RectTransform));
        var rt = (RectTransform)go.transform;
        rt.SetParent(parent, false);
        return rt;
    }

    public static void Stretch(RectTransform rt, float inset = 0f)
    {
        rt.anchorMin = Vector2.zero;
        rt.anchorMax = Vector2.one;
        rt.offsetMin = new Vector2(inset, inset);
        rt.offsetMax = new Vector2(-inset, -inset);
    }

    public static void Anchor(RectTransform rt, Vector2 anchorMin, Vector2 anchorMax, Vector2 pivot, Vector2 position, Vector2 size)
    {
        rt.anchorMin = anchorMin;
        rt.anchorMax = anchorMax;
        rt.pivot = pivot;
        rt.anchoredPosition = position;
        rt.sizeDelta = size;
    }

    public static Image AddImage(Transform parent, string name, Color color, Sprite sprite = null, bool raycast = false)
    {
        var rt = NewRect(parent, name);
        var img = rt.gameObject.AddComponent<Image>();
        img.color = color;
        img.raycastTarget = raycast;
        if (sprite != null)
        {
            img.sprite = sprite;
            img.type = sprite.border.sqrMagnitude > 0f ? Image.Type.Sliced : Image.Type.Simple;
            img.pixelsPerUnitMultiplier = 1f;
        }
        return img;
    }

    public static TextMeshProUGUI AddText(Transform parent, string text, float size, Color color,
                                          TextAlignmentOptions align = TextAlignmentOptions.Left,
                                          bool display = false, FontStyles style = FontStyles.Normal, bool wrap = false)
    {
        var rt = NewRect(parent, "Text");
        var tmp = rt.gameObject.AddComponent<TextMeshProUGUI>();
        tmp.font = display ? UITheme.DisplayFont : UITheme.BodyFont;
        tmp.text = text;
        tmp.fontSize = size;
        tmp.color = color;
        tmp.alignment = align;
        tmp.fontStyle = style;
        tmp.textWrappingMode = wrap ? TextWrappingModes.Normal : TextWrappingModes.NoWrap;
        tmp.overflowMode = TextOverflowModes.Overflow;
        tmp.raycastTarget = false;
        return tmp;
    }

    // Buttons

    public static AnimatedButton AddButton(Transform parent, string label, Vector2 size, ButtonStyle style, Action onClick = null)
    {
        var root = NewRect(parent, "Button_" + label);
        root.sizeDelta = size;
        var group = root.gameObject.AddComponent<CanvasGroup>();
        var btn = root.gameObject.AddComponent<AnimatedButton>();
        btn.group = group;

        int radius = Mathf.Clamp(Mathf.RoundToInt(size.y * 0.28f), 8, 28);

        // Soft glow behind primary buttons.
        if (style == ButtonStyle.Primary)
        {
            Image glow = AddImage(root, "Glow", UITheme.WithAlpha(UITheme.Accent, 0f), UISprites.Glow);
            Stretch(glow.rectTransform, -size.y * 0.55f);
            btn.glow = glow;
            btn.pulse = true;
            btn.clickSound = UiSound.Confirm;
        }

        Image border = AddImage(root, "Border", Color.white, UISprites.Rounded(radius), true);
        Stretch(border.rectTransform);
        Image fill = AddImage(root, "Fill", Color.white, UISprites.Rounded(Mathf.Max(4, radius - 2)));
        Stretch(fill.rectTransform, 2f);
        btn.border = border;
        btn.fill = fill;

        var text = AddText(root, label, Mathf.Round(size.y * 0.34f), Color.white, TextAlignmentOptions.Center, true);
        Stretch(text.rectTransform, 8f);
        btn.label = text;

        switch (style)
        {
            case ButtonStyle.Primary:
                btn.fillNormal = UITheme.Accent;
                btn.fillHover = UITheme.AccentSoft;
                btn.fillPressed = UITheme.AccentDeep;
                btn.borderNormal = UITheme.AccentSoft;
                btn.borderHover = Color.white;
                btn.labelNormal = Color.white;
                btn.labelHover = Color.white;
                break;
            case ButtonStyle.Danger:
                btn.fillNormal = new Color(0.22f, 0.06f, 0.07f, 0.92f);
                btn.fillHover = new Color(0.55f, 0.11f, 0.13f, 0.98f);
                btn.fillPressed = new Color(0.35f, 0.07f, 0.09f, 1f);
                btn.borderNormal = UITheme.WithAlpha(UITheme.Danger, 0.55f);
                btn.borderHover = UITheme.Danger;
                btn.labelNormal = new Color(1f, 0.82f, 0.82f);
                btn.labelHover = Color.white;
                break;
            case ButtonStyle.Ghost:
                btn.fillNormal = new Color(1f, 1f, 1f, 0f);
                btn.fillHover = new Color(1f, 1f, 1f, 0.12f);
                btn.fillPressed = new Color(1f, 1f, 1f, 0.06f);
                btn.borderNormal = new Color(1f, 1f, 1f, 0f);
                btn.borderHover = UITheme.WithAlpha(UITheme.Cyan, 0.7f);
                btn.labelNormal = UITheme.TextMuted;
                btn.labelHover = Color.white;
                break;
            default: // Secondary
                btn.fillNormal = UITheme.PanelLight;
                btn.fillHover = new Color(0.14f, 0.20f, 0.29f, 0.97f);
                btn.fillPressed = new Color(0.06f, 0.09f, 0.13f, 1f);
                btn.borderNormal = UITheme.Border;
                btn.borderHover = UITheme.Cyan;
                btn.labelNormal = UITheme.TextPrimary;
                btn.labelHover = Color.white;
                break;
        }

        if (onClick != null) btn.Clicked += onClick;
        return btn;
    }

    /// <summary>Round icon button (used for previous / next arrows).</summary>
    public static AnimatedButton AddIconButton(Transform parent, string name, float diameter, Sprite icon, Action onClick = null)
    {
        var root = NewRect(parent, "IconButton_" + name);
        root.sizeDelta = new Vector2(diameter, diameter);
        var group = root.gameObject.AddComponent<CanvasGroup>();
        var btn = root.gameObject.AddComponent<AnimatedButton>();
        btn.group = group;

        Image border = AddImage(root, "Border", Color.white, UISprites.Circle, true);
        Stretch(border.rectTransform);
        Image fill = AddImage(root, "Fill", Color.white, UISprites.Circle);
        Stretch(fill.rectTransform, 2f);
        Image glyph = AddImage(root, "Icon", UITheme.TextPrimary, icon);
        Stretch(glyph.rectTransform, diameter * 0.27f);

        btn.border = border;
        btn.fill = fill;
        btn.fillNormal = UITheme.PanelLight;
        btn.fillHover = new Color(0.14f, 0.20f, 0.29f, 0.97f);
        btn.fillPressed = new Color(0.06f, 0.09f, 0.13f, 1f);
        btn.borderNormal = UITheme.Border;
        btn.borderHover = UITheme.Accent;
        btn.labelNormal = UITheme.TextPrimary;
        btn.labelHover = Color.white;
        btn.hoverScale = 1.1f;

        if (onClick != null) btn.Clicked += onClick;
        return btn;
    }

    // Sliders

    public static Slider AddSlider(Transform parent, Vector2 size, float min, float max, float value, Action<float> onChanged)
    {
        var root = NewRect(parent, "Slider");
        root.sizeDelta = size;
        var slider = root.gameObject.AddComponent<Slider>();

        Image track = AddImage(root, "Track", UITheme.Track, UISprites.Rounded(6));
        Anchor(track.rectTransform, new Vector2(0f, 0.5f), new Vector2(1f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(0f, 12f));

        var fillArea = NewRect(root, "Fill Area");
        Anchor(fillArea, new Vector2(0f, 0.5f), new Vector2(1f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(0f, 12f));
        Image fill = AddImage(fillArea, "Fill", UITheme.Accent, UISprites.Rounded(6));
        fill.rectTransform.anchorMin = Vector2.zero;
        fill.rectTransform.anchorMax = new Vector2(0.5f, 1f);
        fill.rectTransform.offsetMin = Vector2.zero;
        fill.rectTransform.offsetMax = Vector2.zero;

        var slideArea = NewRect(root, "Handle Slide Area");
        slideArea.anchorMin = Vector2.zero;
        slideArea.anchorMax = Vector2.one;
        slideArea.offsetMin = new Vector2(18f, 0f);
        slideArea.offsetMax = new Vector2(-18f, 0f);

        Image handleRing = AddImage(slideArea, "Handle", Color.white, UISprites.Circle, true);
        handleRing.rectTransform.anchorMin = new Vector2(0.5f, 0.5f);
        handleRing.rectTransform.anchorMax = new Vector2(0.5f, 0.5f);
        handleRing.rectTransform.sizeDelta = new Vector2(38f, 38f);
        Image handleCore = AddImage(handleRing.rectTransform, "Core", UITheme.Accent, UISprites.Circle);
        Stretch(handleCore.rectTransform, 8f);

        slider.fillRect = fill.rectTransform;
        slider.handleRect = handleRing.rectTransform;
        slider.targetGraphic = handleRing;
        slider.direction = Slider.Direction.LeftToRight;
        slider.minValue = min;
        slider.maxValue = max;
        slider.SetValueWithoutNotify(value);
        if (onChanged != null) slider.onValueChanged.AddListener(v => onChanged(v));
        return slider;
    }

    // Stat bars

    public static StatBar AddStatBar(Transform parent, string label, Vector2 size, Color fillColor)
    {
        var root = NewRect(parent, "StatBar_" + label);
        root.sizeDelta = size;
        var bar = root.gameObject.AddComponent<StatBar>();

        var labelText = AddText(root, label, Mathf.Round(size.y * 0.52f), UITheme.TextMuted, TextAlignmentOptions.Left, false, FontStyles.Bold);
        Anchor(labelText.rectTransform, new Vector2(0f, 0f), new Vector2(0.40f, 1f), new Vector2(0f, 0.5f), Vector2.zero, Vector2.zero);

        Image track = AddImage(root, "Track", UITheme.Track, UISprites.Rounded(6));
        Anchor(track.rectTransform, new Vector2(0.41f, 0.5f), new Vector2(0.87f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(0f, Mathf.Max(10f, size.y * 0.28f)));

        Image fill = AddImage(track.rectTransform, "Fill", fillColor, UISprites.Rounded(6));
        fill.rectTransform.anchorMin = Vector2.zero;
        fill.rectTransform.anchorMax = new Vector2(0f, 1f);
        fill.rectTransform.offsetMin = Vector2.zero;
        fill.rectTransform.offsetMax = Vector2.zero;

        var valueText = AddText(root, "0", Mathf.Round(size.y * 0.56f), UITheme.TextPrimary, TextAlignmentOptions.Right, true);
        Anchor(valueText.rectTransform, new Vector2(0.88f, 0f), new Vector2(1f, 1f), new Vector2(1f, 0.5f), Vector2.zero, Vector2.zero);

        bar.fill = fill.rectTransform;
        bar.fillImage = fill;
        bar.valueText = valueText;
        return bar;
    }
}

/// <summary>Animated 0-100 stat bar (label, filled track, number).</summary>
public class StatBar : MonoBehaviour
{
    public RectTransform fill;
    public Image fillImage;
    public TextMeshProUGUI valueText;

    private float current;
    private float target;

    public void Set(int value, bool instant = false)
    {
        target = Mathf.Clamp01(value / 100f);
        if (valueText != null) valueText.text = value.ToString();
        if (instant) { current = target; ApplyFill(); }
    }

    private void Update()
    {
        if (Mathf.Abs(current - target) < 0.0005f) return;
        current = Mathf.Lerp(current, target, 1f - Mathf.Exp(-9f * Time.unscaledDeltaTime));
        ApplyFill();
    }

    private void ApplyFill()
    {
        if (fill != null) fill.anchorMax = new Vector2(current, 1f);
    }
}
