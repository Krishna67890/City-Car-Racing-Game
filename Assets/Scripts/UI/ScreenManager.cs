using System;
using System.Collections;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

/// <summary>
/// Owns a set of UIScreens: shows one at a time with transitions, keeps a back stack,
/// handles the Escape key and shows toast notifications.
/// </summary>
public class ScreenManager : MonoBehaviour
{
    private readonly Dictionary<string, UIScreen> screens = new Dictionary<string, UIScreen>();
    private readonly Stack<string> history = new Stack<string>();
    private UIScreen current;
    private string homeId;

    private CanvasGroup toastGroup;
    private TextMeshProUGUI toastLabel;
    private Coroutine toastRoutine;

    public string CurrentId => current != null ? current.screenId : null;
    public bool CanGoBack => history.Count > 0;

    /// <summary>Raised after the visible screen changes (id of the new screen).</summary>
    public event Action<string> ScreenChanged;

    public void Register(UIScreen screen, bool isHome = false)
    {
        screens[screen.screenId] = screen;
        if (isHome) homeId = screen.screenId;
        screen.Present(false, true);
    }

    public bool Has(string id) { return screens.ContainsKey(id); }

    public void Show(string id, bool addToHistory = true, bool instant = false)
    {
        if (!screens.TryGetValue(id, out UIScreen next))
        {
            Debug.LogError("[ScreenManager] Unknown screen '" + id + "'");
            return;
        }
        if (next == current) return;

        if (current != null)
        {
            if (addToHistory) history.Push(current.screenId);
            current.Present(false, instant);
        }

        current = next;
        next.Present(true, instant, instant ? 0f : 0.07f);
        ScreenChanged?.Invoke(id);
    }

    /// <summary>Go back to the previous screen (or home). Returns false when already at the bottom.</summary>
    public bool Back()
    {
        string target = null;
        if (history.Count > 0) target = history.Pop();
        else if (homeId != null && CurrentId != homeId) target = homeId;
        if (target == null) return false;

        Show(target, false);
        return true;
    }

    private void Update()
    {
        if (Input.GetKeyDown(KeyCode.Escape) && CanGoBackFromHere())
        {
            if (Back()) AudioManager.Play(UiSound.Back);
        }
    }

    private bool CanGoBackFromHere()
    {
        return current != null && current.screenId != homeId;
    }

    // Toast notifications

    public void SetToastParent(RectTransform parent)
    {
        if (toastGroup != null) return;

        RectTransform root = UIFactory.NewRect(parent, "Toast");
        UIFactory.Anchor(root, new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(0.5f, 0f),
                         new Vector2(0f, 64f), new Vector2(760f, 64f));
        toastGroup = root.gameObject.AddComponent<CanvasGroup>();
        toastGroup.alpha = 0f;
        toastGroup.blocksRaycasts = false;
        toastGroup.interactable = false;

        UIFactory.AddImage(root, "Border", UITheme.Border, UISprites.Rounded(32));
        Image fill = UIFactory.AddImage(root, "Fill", UITheme.PanelLight, UISprites.Rounded(32));
        UIFactory.Stretch(fill.rectTransform, 2f);

        toastLabel = UIFactory.AddText(root, "", 26f, UITheme.TextPrimary, TextAlignmentOptions.Center);
        UIFactory.Stretch(toastLabel.rectTransform, 12f);
    }

    public void Toast(string message, float seconds = 2.4f)
    {
        if (toastGroup == null) return;
        toastLabel.text = message;
        if (toastRoutine != null) StopCoroutine(toastRoutine);
        toastRoutine = StartCoroutine(ToastRoutine(seconds));
    }

    private IEnumerator ToastRoutine(float seconds)
    {
        float t = 0f;
        while (t < 0.2f) { t += Time.unscaledDeltaTime; toastGroup.alpha = Mathf.Clamp01(t / 0.2f); yield return null; }
        toastGroup.alpha = 1f;
        float w = 0f;
        while (w < seconds) { w += Time.unscaledDeltaTime; yield return null; }
        t = 0f;
        while (t < 0.35f) { t += Time.unscaledDeltaTime; toastGroup.alpha = 1f - Mathf.Clamp01(t / 0.35f); yield return null; }
        toastGroup.alpha = 0f;
        toastRoutine = null;
    }
}
