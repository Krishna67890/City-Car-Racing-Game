using System;
using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

public enum ButtonStyle { Primary, Secondary, Ghost, Danger, Icon }

/// <summary>
/// Premium button behaviour: smooth hover / press scale and colour blends, optional idle pulse,
/// hover + click sounds. Uses unscaled time so it also works while the game is paused.
/// Built by UIFactory.Button(...).
/// </summary>
public class AnimatedButton : MonoBehaviour,
    IPointerEnterHandler, IPointerExitHandler, IPointerDownHandler, IPointerUpHandler, IPointerClickHandler
{
    public event Action Clicked;

    [Header("Visual parts")]
    public Image border;
    public Image fill;
    public Image glow;
    public TextMeshProUGUI label;
    public CanvasGroup group;

    [Header("Colours")]
    public Color fillNormal = Color.gray;
    public Color fillHover = Color.white;
    public Color fillPressed = Color.black;
    public Color borderNormal = Color.white;
    public Color borderHover = Color.white;
    public Color labelNormal = Color.white;
    public Color labelHover = Color.white;

    [Header("Behaviour")]
    public bool pulse;
    public float hoverScale = 1.04f;
    public float pressScale = 0.96f;
    public UiSound clickSound = UiSound.Click;

    private bool hovered, pressed, interactable = true;
    private float hoverBlend;

    public bool Interactable
    {
        get => interactable;
        set
        {
            interactable = value;
            if (group != null) group.alpha = value ? 1f : 0.45f;
        }
    }

    private void OnEnable()
    {
        hovered = pressed = false;
        hoverBlend = 0f;
        transform.localScale = Vector3.one;
        Apply(0f);
    }

    private void Update()
    {
        float dt = Time.unscaledDeltaTime;
        float target = 1f;
        if (interactable)
        {
            if (pressed) target = pressScale;
            else if (hovered) target = hoverScale;
            else if (pulse) target = 1f + 0.018f * Mathf.Sin(Time.unscaledTime * 3.2f);
        }

        transform.localScale = Vector3.Lerp(transform.localScale, Vector3.one * target, 1f - Mathf.Exp(-18f * dt));
        hoverBlend = Mathf.MoveTowards(hoverBlend, (hovered || pressed) && interactable ? 1f : 0f, dt * 7f);
        Apply(hoverBlend);

        if (glow != null)
        {
            float idle = pulse ? 0.30f + 0.12f * Mathf.Sin(Time.unscaledTime * 3.2f) : 0f;
            Color c = glow.color;
            c.a = Mathf.Lerp(idle, 0.55f, hoverBlend);
            glow.color = c;
        }
    }

    private void Apply(float h)
    {
        Color f = Color.Lerp(fillNormal, pressed ? fillPressed : fillHover, h);
        if (fill != null) fill.color = f;
        if (border != null) border.color = Color.Lerp(borderNormal, borderHover, h);
        if (label != null) label.color = Color.Lerp(labelNormal, labelHover, h);
    }

    /// <summary>Activate the button from code (keyboard shortcuts, automated tests).</summary>
    public void Invoke()
    {
        if (!interactable) { AudioManager.Play(UiSound.Error); return; }
        AudioManager.Play(clickSound);
        Clicked?.Invoke();
    }

    public void OnPointerEnter(PointerEventData e)
    {
        if (!interactable) return;
        hovered = true;
        AudioManager.Play(UiSound.Hover);
    }

    public void OnPointerExit(PointerEventData e) { hovered = false; pressed = false; }
    public void OnPointerDown(PointerEventData e) { if (e.button == PointerEventData.InputButton.Left) pressed = true; }
    public void OnPointerUp(PointerEventData e) { pressed = false; }

    public void OnPointerClick(PointerEventData e)
    {
        if (e.button == PointerEventData.InputButton.Left) Invoke();
    }
}
