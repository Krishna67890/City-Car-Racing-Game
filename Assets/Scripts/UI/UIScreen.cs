using System.Collections;
using UnityEngine;

/// <summary>
/// A full-screen UI page with a smooth fade + slide transition. Register it with a ScreenManager.
/// Override OnScreenShown / OnScreenHidden to refresh content or save data.
/// </summary>
[RequireComponent(typeof(CanvasGroup))]
public class UIScreen : MonoBehaviour
{
    public string screenId;
    public float slideDistance = 56f;

    public CanvasGroup Group { get; private set; }
    public RectTransform Rect { get; private set; }
    public bool IsVisible => gameObject.activeSelf && Group.alpha > 0.01f;

    private Coroutine running;

    private void Awake() { Cache(); }

    private void Cache()
    {
        if (Group == null) Group = GetComponent<CanvasGroup>();
        if (Rect == null) Rect = (RectTransform)transform;
    }

    /// <summary>Called before the screen starts appearing. Refresh data here.</summary>
    public virtual void OnScreenWillShow() { }
    /// <summary>Called when the show transition has finished.</summary>
    public virtual void OnScreenShown() { }
    /// <summary>Called when the hide transition has finished.</summary>
    public virtual void OnScreenHidden() { }

    public void Present(bool show, bool instant, float delay = 0f)
    {
        Cache();
        if (running != null) StopCoroutine(running);

        if (instant || !isActiveAndEnabled && !show)
        {
            if (show) OnScreenWillShow();
            gameObject.SetActive(show);
            Group.alpha = show ? 1f : 0f;
            Group.interactable = show;
            Group.blocksRaycasts = show;
            Rect.anchoredPosition = Vector2.zero;
            if (show) OnScreenShown(); else OnScreenHidden();
            return;
        }

        if (show) { gameObject.SetActive(true); OnScreenWillShow(); }
        running = StartCoroutine(Transition(show, delay));
    }

    private IEnumerator Transition(bool show, float delay)
    {
        Group.interactable = false;
        Group.blocksRaycasts = show;
        if (show) Group.alpha = 0f;

        if (delay > 0f)
        {
            float w = 0f;
            while (w < delay) { w += Time.unscaledDeltaTime; yield return null; }
        }

        float duration = show ? UITheme.ScreenIn : UITheme.ScreenOut;
        float elapsed = 0f;
        float startAlpha = Group.alpha;

        while (elapsed < duration)
        {
            elapsed += Time.unscaledDeltaTime;
            float t = Mathf.Clamp01(elapsed / duration);
            if (show)
            {
                float e = 1f - Mathf.Pow(1f - t, 3f);          // ease out
                Group.alpha = Mathf.Lerp(startAlpha, 1f, e);
                Rect.anchoredPosition = new Vector2(slideDistance * (1f - e), 0f);
            }
            else
            {
                float e = t * t;                                // ease in
                Group.alpha = Mathf.Lerp(startAlpha, 0f, e);
                Rect.anchoredPosition = new Vector2(-slideDistance * 0.5f * e, 0f);
            }
            yield return null;
        }

        Rect.anchoredPosition = Vector2.zero;
        running = null;
        if (show)
        {
            Group.alpha = 1f;
            Group.interactable = true;
            OnScreenShown();
        }
        else
        {
            Group.alpha = 0f;
            gameObject.SetActive(false);
            OnScreenHidden();
        }
    }
}
