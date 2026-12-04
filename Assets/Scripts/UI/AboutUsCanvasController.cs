using System;
using System.Collections;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

/// <summary>
/// About Us screen for City Car Racing using Unity UI and TextMeshPro.
/// </summary>
public class AboutUsCanvasController : MonoBehaviour
{
    public event Action BackRequested;

    private static readonly Color CanvasBlack     = new Color(0.03f, 0.035f, 0.048f, 0.98f);
    private static readonly Color CardObsidian    = new Color(0.06f, 0.07f, 0.095f, 0.98f);
    private static readonly Color CardSurface     = new Color(0.085f, 0.095f, 0.13f, 0.98f);
    private static readonly Color RacingRed       = new Color(0.86f, 0.15f, 0.15f, 1f);
    private static readonly Color RacingRedHover  = new Color(0.95f, 0.25f, 0.25f, 1f);
    private static readonly Color RacingRedDeep   = new Color(0.62f, 0.09f, 0.09f, 1f);
    private static readonly Color HairlineWhite   = new Color(1f, 1f, 1f, 0.12f);

    private struct TeamMember
    {
        public string Name;
        public string Role;
        public string Initials;
        public string Number;
        public string Handle;
        public string InstagramUrl;
    }

    private static readonly TeamMember[] Team =
    {
        new TeamMember
        {
            Name = "Krishna Patil",
            Role = "Game Developer",
            Initials = "KP",
            Number = "#01",
            Handle = "@mr.krishna_rajput_12",
            InstagramUrl = "https://www.instagram.com/mr.krishna_rajput_12/",
        },
        new TeamMember
        {
            Name = "Girish Sonar",
            Role = "Development Team",
            Initials = "GS",
            Number = "#02",
            Handle = "@gxirish",
            InstagramUrl = "https://www.instagram.com/gxirish/",
        },
        new TeamMember
        {
            Name = "Krutika Sonawne",
            Role = "Development Team",
            Initials = "KS",
            Number = "#03",
            Handle = "@krutika_sonawane_26",
            InstagramUrl = "https://www.instagram.com/krutika_sonawane_26/",
        },
        new TeamMember
        {
            Name = "Arti Shinde",
            Role = "Development Team",
            Initials = "AS",
            Number = "#04",
            Handle = "@artishinde1747",
            InstagramUrl = "https://www.instagram.com/artishinde1747/",
        },
    };

    private Canvas rootCanvas;
    private CanvasGroup canvasGroup;
    private ScrollRect scrollRect;
    private RectTransform contentRect;
    private RectTransform overviewAnchor;
    private RectTransform storyAnchor;
    private RectTransform featuresAnchor;
    private RectTransform teamAnchor;
    private RectTransform updatesAnchor;
    private Coroutine fadeRoutine;
    private Coroutine scrollRoutine;
    private bool isOpen;

    public bool IsOpen => isOpen;

    public static AboutUsCanvasController Create(Action onBackToGarage)
    {
        var host = new GameObject("AboutUs_UI_Controller");
        var ctrl = host.AddComponent<AboutUsCanvasController>();
        if (onBackToGarage != null) ctrl.BackRequested += onBackToGarage;
        ctrl.BuildUi();
        ctrl.HideImmediate();
        return ctrl;
    }

    private void Update()
    {
        if (isOpen && Input.GetKeyDown(KeyCode.Escape))
        {
            Close();
        }
    }

    public void Open()
    {
        if (rootCanvas == null) BuildUi();
        rootCanvas.gameObject.SetActive(true);
        isOpen = true;
        if (scrollRect != null) scrollRect.verticalNormalizedPosition = 1f;
        StartFade(true);
    }

    public void Close()
    {
        if (!isOpen) return;
        isOpen = false;
        AudioManager.Play(UiSound.Back);
        StartFade(false, () =>
        {
            if (rootCanvas != null) rootCanvas.gameObject.SetActive(false);
            BackRequested?.Invoke();
        });
    }

    public void HideImmediate()
    {
        isOpen = false;
        if (canvasGroup != null)
        {
            canvasGroup.alpha = 0f;
            canvasGroup.blocksRaycasts = false;
            canvasGroup.interactable = false;
        }
        if (rootCanvas != null) rootCanvas.gameObject.SetActive(false);
    }

    private void StartFade(bool show, Action onComplete = null)
    {
        if (fadeRoutine != null) StopCoroutine(fadeRoutine);
        fadeRoutine = StartCoroutine(FadeRoutine(show, onComplete));
    }

    private IEnumerator FadeRoutine(bool show, Action onComplete)
    {
        if (canvasGroup == null) yield break;
        canvasGroup.blocksRaycasts = show;
        canvasGroup.interactable = show;
        float start = canvasGroup.alpha;
        float target = show ? 1f : 0f;
        float dur = show ? UITheme.ScreenIn : UITheme.ScreenOut;
        float t = 0f;
        while (t < dur)
        {
            t += Time.unscaledDeltaTime;
            canvasGroup.alpha = Mathf.Lerp(start, target, Mathf.Clamp01(t / dur));
            yield return null;
        }
        canvasGroup.alpha = target;
        fadeRoutine = null;
        onComplete?.Invoke();
    }

    private void ScrollToTarget(RectTransform section)
    {
        if (scrollRect == null || contentRect == null || section == null) return;
        Canvas.ForceUpdateCanvases();
        float contentHeight = contentRect.rect.height;
        float viewportHeight = scrollRect.viewport.rect.height;
        float maxScroll = Mathf.Max(1f, contentHeight - viewportHeight);
        float offsetFromTop = -section.anchoredPosition.y;
        float targetNormalized = Mathf.Clamp01(1f - (offsetFromTop / maxScroll));
        if (scrollRoutine != null) StopCoroutine(scrollRoutine);
        scrollRoutine = StartCoroutine(SmoothScrollRoutine(targetNormalized));
    }

    private IEnumerator SmoothScrollRoutine(float target)
    {
        float start = scrollRect.verticalNormalizedPosition;
        float t = 0f;
        const float duration = 0.35f;
        while (t < duration)
        {
            t += Time.unscaledDeltaTime;
            float eased = 1f - Mathf.Pow(1f - Mathf.Clamp01(t / duration), 3f);
            scrollRect.verticalNormalizedPosition = Mathf.Lerp(start, target, eased);
            yield return null;
        }
        scrollRect.verticalNormalizedPosition = target;
        scrollRoutine = null;
    }

    private void BuildUi()
    {
        UIFactory.EnsureEventSystem();
        rootCanvas = UIFactory.CreateCanvas("AboutUsCanvas", 90);
        rootCanvas.transform.SetParent(transform, false);

        var rootRect = rootCanvas.GetComponent<RectTransform>();
        canvasGroup = rootCanvas.gameObject.AddComponent<CanvasGroup>();

        Image backdrop = UIFactory.AddImage(rootRect, "Backdrop", CanvasBlack, null, true);
        UIFactory.Stretch(backdrop.rectTransform);

        // Racing red top accent bar
        Image topStripe = UIFactory.AddImage(rootRect, "TopStripe", RacingRed);
        UIFactory.Anchor(topStripe.rectTransform, new Vector2(0f, 1f), new Vector2(1f, 1f), new Vector2(0.5f, 1f), Vector2.zero, new Vector2(0f, 5f));

        // Sticky Header Bar
        RectTransform header = UIFactory.NewRect(rootRect, "HeaderBar");
        UIFactory.Anchor(header, new Vector2(0f, 1f), new Vector2(1f, 1f), new Vector2(0.5f, 1f), new Vector2(0f, -5f), new Vector2(0f, 92f));
        Image headerBg = header.gameObject.AddComponent<Image>();
        headerBg.color = CardObsidian;

        Image headerLine = UIFactory.AddImage(header, "HeaderBorder", HairlineWhite);
        UIFactory.Anchor(headerLine.rectTransform, new Vector2(0f, 0f), new Vector2(1f, 0f), new Vector2(0.5f, 0f), Vector2.zero, new Vector2(0f, 2f));

        var brand = UIFactory.AddText(header, "CITY CAR RACING", 34f, UITheme.TextPrimary, TextAlignmentOptions.MidlineLeft, true, FontStyles.Bold);
        UIFactory.Anchor(brand.rectTransform, new Vector2(0f, 0f), new Vector2(0.32f, 1f), new Vector2(0f, 0.5f), new Vector2(44f, 0f), Vector2.zero);

        // Quick Section Jump Navigation
        RectTransform navRow = UIFactory.NewRect(header, "SectionNav");
        UIFactory.Anchor(navRow, new Vector2(0.30f, 0.15f), new Vector2(0.78f, 0.85f), new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.zero);
        var navLayout = navRow.gameObject.AddComponent<HorizontalLayoutGroup>();
        navLayout.spacing = 10f;
        navLayout.childAlignment = TextAnchor.MiddleCenter;
        navLayout.childControlWidth = false;
        navLayout.childControlHeight = false;

        AddNavTab(navRow, "Overview", () => ScrollToTarget(overviewAnchor));
        AddNavTab(navRow, "Story", () => ScrollToTarget(storyAnchor));
        AddNavTab(navRow, "Features", () => ScrollToTarget(featuresAnchor));
        AddNavTab(navRow, "Team", () => ScrollToTarget(teamAnchor));
        AddNavTab(navRow, "Updates", () => ScrollToTarget(updatesAnchor));

        AnimatedButton topBackBtn = CreateRedButton(header, "BACK TO GARAGE", new Vector2(260f, 54f), Close);
        UIFactory.Anchor(topBackBtn.GetComponent<RectTransform>(), new Vector2(1f, 0.5f), new Vector2(1f, 0.5f), new Vector2(1f, 0.5f), new Vector2(-40f, 0f), new Vector2(260f, 54f));

        // Scrollable Body Area
        RectTransform scrollRoot = UIFactory.NewRect(rootRect, "AboutScrollView");
        scrollRoot.anchorMin = Vector2.zero;
        scrollRoot.anchorMax = Vector2.one;
        scrollRoot.offsetMin = new Vector2(0f, 0f);
        scrollRoot.offsetMax = new Vector2(0f, -97f);

        scrollRect = scrollRoot.gameObject.AddComponent<ScrollRect>();
        scrollRect.horizontal = false;
        scrollRect.vertical = true;
        scrollRect.movementType = ScrollRect.MovementType.Elastic;
        scrollRect.scrollSensitivity = 36f;

        RectTransform viewport = UIFactory.NewRect(scrollRoot, "Viewport");
        UIFactory.Stretch(viewport);
        viewport.gameObject.AddComponent<Image>().color = new Color(0f, 0f, 0f, 0.01f);
        viewport.gameObject.AddComponent<Mask>().showMaskGraphic = false;
        scrollRect.viewport = viewport;

        contentRect = UIFactory.NewRect(viewport, "Content");
        contentRect.anchorMin = new Vector2(0f, 1f);
        contentRect.anchorMax = new Vector2(1f, 1f);
        contentRect.pivot = new Vector2(0.5f, 1f);
        contentRect.anchoredPosition = Vector2.zero;
        var vLayout = contentRect.gameObject.AddComponent<VerticalLayoutGroup>();
        vLayout.padding = new RectOffset(72, 72, 36, 48);
        vLayout.spacing = 32f;
        vLayout.childControlWidth = true;
        vLayout.childControlHeight = true;
        vLayout.childForceExpandWidth = true;
        vLayout.childForceExpandHeight = false;
        var fitter = contentRect.gameObject.AddComponent<ContentSizeFitter>();
        fitter.verticalFit = ContentSizeFitter.FitMode.PreferredSize;
        scrollRect.content = contentRect;

        // 1. Hero / About the Game
        overviewAnchor = BuildSectionCard(contentRect, "HeroCard", CardObsidian, RacingRed);
        AddLabel(overviewAnchor, "ABOUT US  ·  CITY CAR RACING", 18f, RacingRedHover, true, FontStyles.Bold);
        AddLabel(overviewAnchor, "CITY CAR RACING", 48f, UITheme.TextPrimary, true, FontStyles.Bold);
        AddLabel(
            overviewAnchor,
            "City Car Racing is an exciting 3D racing game built for speed, sharp street-circuit cornering, and fierce competition. Take the wheel across realistic city environments in Day and Night modes, challenge competitive AI opponents in intense four-lap racing challenges, unlock and customize sports cars in the Garage, and earn achievements, rewards, and driver progression.",
            23f,
            UITheme.TextPrimary,
            false,
            FontStyles.Normal,
            true
        );

        // 2. Our Story & Our Mission
        storyAnchor = NewRow(contentRect, "StoryMissionRow", 24f);
        RectTransform storyCard = BuildFlexCard(storyAnchor, "StoryCard", CardObsidian);
        AddLabel(storyCard, "OUR STORY", 26f, RacingRedHover, true, FontStyles.Bold);
        AddLabel(
            storyCard,
            "City Car Racing began with a shared passion for responsive 3D street racing. We wanted to craft an approachable yet competitive city circuit racer where every vehicle handles differently, the Garage lets drivers upgrade and inspect their lineup, and every lap rewards precision driving.",
            21f,
            UITheme.TextMuted,
            false,
            FontStyles.Normal,
            true
        );

        RectTransform missionCard = BuildFlexCard(storyAnchor, "MissionCard", CardObsidian);
        AddLabel(missionCard, "OUR MISSION", 26f, RacingRedHover, true, FontStyles.Bold);
        AddLabel(
            missionCard,
            "Our mission is to deliver smooth, thrilling 3D racing across desktop and mobile devices—combining believable urban circuits, fair AI competition, clear race telemetry, and rewarding progression where every victory and collected coin counts.",
            21f,
            UITheme.TextMuted,
            false,
            FontStyles.Normal,
            true
        );

        // 3. Game Features
        featuresAnchor = BuildSectionCard(contentRect, "FeaturesCard", CardObsidian, HairlineWhite);
        AddLabel(featuresAnchor, "GAME FEATURES", 30f, UITheme.TextPrimary, true, FontStyles.Bold);
        string[] featureLines =
        {
            "◆  Realistic city racing environments with urban landmarks and wide apexes",
            "◆  Multiple selectable sports cars with distinct speed, acceleration, handling, and braking",
            "◆  Day and Night racing modes with dynamic atmospheric lighting and active headlights",
            "◆  Competitive AI opponents battling through every corner and straightaway",
            "◆  Four-lap racing challenges and configurable multi-lap circuits",
            "◆  Vehicle collection, Showroom unlocks, and five Garage customization upgrade stages",
            "◆  Achievements, track coin rewards, XP progression, and driver career profiles",
        };
        foreach (string line in featureLines)
        {
            AddLabel(featuresAnchor, line, 21f, UITheme.TextPrimary, false, FontStyles.Normal, true);
        }

        // 4. Meet the Team (4 Developer Cards with Clickable Instagram Buttons)
        teamAnchor = BuildSectionCard(contentRect, "TeamSection", CardObsidian, RacingRed);
        AddLabel(teamAnchor, "MEET THE TEAM", 30f, UITheme.TextPrimary, true, FontStyles.Bold);
        AddLabel(teamAnchor, "Tap any Instagram button below to open the developer's profile.", 20f, UITheme.TextMuted, false, FontStyles.Normal, true);

        RectTransform teamGrid = NewRow(teamAnchor, "TeamCardsRow", 20f);
        foreach (TeamMember member in Team)
        {
            BuildTeamMemberCard(teamGrid, member);
        }

        // 5. Future Updates & Credits and Acknowledgements
        updatesAnchor = NewRow(contentRect, "UpdatesCreditsRow", 24f);
        RectTransform updatesCard = BuildFlexCard(updatesAnchor, "UpdatesCard", CardObsidian);
        AddLabel(updatesCard, "FUTURE UPDATES", 26f, RacingRedHover, true, FontStyles.Bold);
        AddLabel(
            updatesCard,
            "• New city circuits, harbor sprints, and elevated night expressways.\n" +
            "• Expanded Garage body kits, liveries, and tuning options.\n" +
            "• Seasonal time-trial events and multiplayer leaderboard tournaments.",
            20f,
            UITheme.TextMuted,
            false,
            FontStyles.Normal,
            true
        );

        RectTransform creditsCard = BuildFlexCard(updatesAnchor, "CreditsCard", CardObsidian);
        AddLabel(creditsCard, "CREDITS & ACKNOWLEDGEMENTS", 26f, RacingRedHover, true, FontStyles.Bold);
        AddLabel(
            creditsCard,
            "Developed with Unity UI and TextMeshPro. Thank you to the creators of the project's 3D vehicles, city environment models, Garage assets, audio effects, and everyone who playtested and shared feedback.",
            20f,
            UITheme.TextMuted,
            false,
            FontStyles.Normal,
            true
        );

        // 6. Official Project Attribution Footer & Back to Garage
        RectTransform footerCard = BuildSectionCard(contentRect, "FooterCard", CardObsidian, RacingRed);
        AddLabel(footerCard, "Developed as an Engineering Graphics Project", 24f, RacingRedHover, true, FontStyles.Bold, true, TextAlignmentOptions.Center);
        AddLabel(footerCard, "Matoshri College of Engineering & Research Centre, Nashik", 22f, UITheme.TextPrimary, true, FontStyles.Bold, true, TextAlignmentOptions.Center);
        AddLabel(footerCard, "City Car Racing \u2013 2026", 19f, UITheme.TextPrimary, false, FontStyles.Bold, false, TextAlignmentOptions.Center);
        AddLabel(footerCard, "\u00A9 2026 City Car Racing. All Rights Reserved.", 17f, UITheme.TextMuted, false, FontStyles.Normal, false, TextAlignmentOptions.Center);

        RectTransform footerBtnRow = NewRow(contentRect, "FooterBtnRow", 24f);
        var spacer = UIFactory.NewRect(footerBtnRow, "Spacer").gameObject.AddComponent<LayoutElement>();
        spacer.flexibleWidth = 1f;
        CreateRedButton(footerBtnRow, "BACK TO GARAGE", new Vector2(280f, 56f), Close);
    }

    private void BuildTeamMemberCard(Transform parent, TeamMember member)
    {
        RectTransform card = BuildFlexCard(parent, "Dev_" + member.Initials, CardSurface);

        // Circular Monogram Avatar Placeholder (no invented portrait images)
        RectTransform badgeHolder = UIFactory.NewRect(card, "AvatarPlaceholder");
        var le = badgeHolder.gameObject.AddComponent<LayoutElement>();
        le.preferredHeight = 96f;
        le.minHeight = 96f;

        Image outerRing = UIFactory.AddImage(badgeHolder, "Ring", RacingRed, UISprites.Circle);
        UIFactory.Anchor(outerRing.rectTransform, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(92f, 92f));
        Image innerDisc = UIFactory.AddImage(outerRing.rectTransform, "Disc", CanvasBlack, UISprites.Circle);
        UIFactory.Stretch(innerDisc.rectTransform, 3f);

        var initialsText = UIFactory.AddText(innerDisc.rectTransform, member.Initials, 30f, Color.white, TextAlignmentOptions.Center, true, FontStyles.Bold);
        UIFactory.Stretch(initialsText.rectTransform, 4f);

        AddLabel(card, member.Name, 24f, UITheme.TextPrimary, true, FontStyles.Bold, true, TextAlignmentOptions.Center);
        AddLabel(card, member.Role.ToUpperInvariant(), 16f, RacingRedHover, true, FontStyles.Bold, false, TextAlignmentOptions.Center);
        AddLabel(card, member.Handle, 16f, UITheme.TextMuted, false, FontStyles.Normal, false, TextAlignmentOptions.Center);

        string url = member.InstagramUrl;
        AnimatedButton igBtn = CreateRedButton(card, "INSTAGRAM", new Vector2(220f, 48f), () =>
        {
            Application.OpenURL(url);
        });
        var btnLe = igBtn.gameObject.AddComponent<LayoutElement>();
        btnLe.preferredHeight = 48f;
        btnLe.minHeight = 48f;
    }

    private RectTransform BuildSectionCard(Transform parent, string name, Color bg, Color borderColor)
    {
        RectTransform card = UIFactory.NewRect(parent, name);
        Image borderImg = card.gameObject.AddComponent<Image>();
        borderImg.color = borderColor;
        borderImg.sprite = UISprites.Rounded(18);
        borderImg.type = Image.Type.Sliced;

        RectTransform inner = UIFactory.NewRect(card, "Inner");
        UIFactory.Stretch(inner, 2f);
        Image bgImg = inner.gameObject.AddComponent<Image>();
        bgImg.color = bg;
        bgImg.sprite = UISprites.Rounded(16);
        bgImg.type = Image.Type.Sliced;

        var parentLayout = card.gameObject.AddComponent<VerticalLayoutGroup>();
        parentLayout.padding = new RectOffset(2, 2, 2, 2);
        parentLayout.childControlWidth = true;
        parentLayout.childControlHeight = true;

        var layout = inner.gameObject.AddComponent<VerticalLayoutGroup>();
        layout.padding = new RectOffset(32, 32, 28, 28);
        layout.spacing = 14f;
        layout.childControlWidth = true;
        layout.childControlHeight = true;
        layout.childForceExpandWidth = true;
        layout.childForceExpandHeight = false;

        return inner;
    }

    private RectTransform BuildFlexCard(Transform parent, string name, Color bg)
    {
        RectTransform card = BuildSectionCard(parent, name, bg, HairlineWhite);
        Transform outer = card.parent;
        var le = outer.gameObject.AddComponent<LayoutElement>();
        le.flexibleWidth = 1f;
        return card;
    }

    private RectTransform NewRow(Transform parent, string name, float spacing)
    {
        RectTransform row = UIFactory.NewRect(parent, name);
        var h = row.gameObject.AddComponent<HorizontalLayoutGroup>();
        h.spacing = spacing;
        h.childAlignment = TextAnchor.UpperCenter;
        h.childControlWidth = true;
        h.childControlHeight = true;
        h.childForceExpandWidth = true;
        h.childForceExpandHeight = false;
        return row;
    }

    private TextMeshProUGUI AddLabel(
        Transform parent,
        string text,
        float fontSize,
        Color color,
        bool display = false,
        FontStyles style = FontStyles.Normal,
        bool wrap = false,
        TextAlignmentOptions align = TextAlignmentOptions.Left)
    {
        var tmp = UIFactory.AddText(parent, text, fontSize, color, align, display, style, wrap);
        var le = tmp.gameObject.AddComponent<LayoutElement>();
        le.minHeight = fontSize * 1.35f;
        return tmp;
    }

    private void AddNavTab(Transform parent, string label, Action onClick)
    {
        AnimatedButton btn = UIFactory.AddButton(parent, label, new Vector2(124f, 44f), ButtonStyle.Ghost, onClick);
        btn.fillHover = new Color(0.86f, 0.15f, 0.15f, 0.22f);
        btn.borderHover = RacingRed;
        btn.labelNormal = UITheme.TextMuted;
        btn.labelHover = Color.white;
    }

    private AnimatedButton CreateRedButton(Transform parent, string label, Vector2 size, Action onClick)
    {
        AnimatedButton btn = UIFactory.AddButton(parent, label, size, ButtonStyle.Primary, onClick);
        btn.fillNormal = RacingRed;
        btn.fillHover = RacingRedHover;
        btn.fillPressed = RacingRedDeep;
        btn.borderNormal = RacingRedHover;
        btn.borderHover = Color.white;
        btn.pulse = false;
        return btn;
    }
}
