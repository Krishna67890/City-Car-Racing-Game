using UnityEngine;
using TMPro;

public class TrialMatchManager : MonoBehaviour
{
    [Header("Trial Match HUD")]
    public TextMeshProUGUI trialMatchBanner;
    public string trialText = "TRIAL MATCH MODE: CITY CAR RACING";

    private void Start()
    {
        if (trialMatchBanner != null)
        {
            trialMatchBanner.text = trialText;
            trialMatchBanner.gameObject.SetActive(true);
        }
    }
}
