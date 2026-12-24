export type LanguageCode = "en" | "vi";

export type ColorScheme = "light" | "dark";

export interface BannerNode {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
}

export interface GitHubLanguageStat {
    name: string;
    percent: number;
}

export interface CachedGitHubSkills {
    updatedAt: number;
    languages: GitHubLanguageStat[];
}

export interface HuggingFaceGeneratedItem {
    generated_text?: string;
}

export type HuggingFaceApiResponse =
    | HuggingFaceGeneratedItem[]
    | { error?: string };

export interface TranslationMap {
    statusText: string;
    role: string;
    statProjects: string;
    statCerts: string;
    statYears: string;
    btnViewProjects: string;
    projectsTitle: string;
    noteLabel: string;
    noteText: string;
    svgDlTrack: string;
    svgDlSafety: string;
    svgDlSync: string;
    svgAiSub: string;
    svgAiScore: string;
    svgBusBrand: string;
    svgBookNow: string;
    svgBusTitle: string;
    svgBusSub: string;
    svgBusC1T: string;
    svgBusC1S: string;
    svgBusC2T: string;
    svgBusC2S: string;
    svgBusC3T: string;
    svgBusC3S: string;
    proj1Name: string;
    proj1Desc: string;
    proj2Name: string;
    proj2Desc: string;
    proj3Name: string;
    proj3Desc: string;
    proj4Name: string;
    proj4Desc: string;
    aboutTitle: string;
    aboutCard1Title: string;
    aboutCard1P1: string;
    aboutCard1P2: string;
    aboutCard2Title: string;
    aboutCard2P1: string;
    aboutCard2P2: string;
    aboutCard3Title: string;
    aboutCard3Intro: string;
    hobby1: string;
    hobby2: string;
    hobby3: string;
    hobby4: string;
    aboutCard4Title: string;
    aboutCard4Intro: string;
    strength1: string;
    strength2: string;
    strength3: string;
    resumeTitle: string;
    eduTitle: string;
    edu1Time: string;
    edu1Status: string;
    edu1School: string;
    edu1Sub: string;
    edu1Desc: string;
    edu2Time: string;
    edu2School: string;
    edu2Sub: string;
    edu2Desc: string;
    edu2Tag1: string;
    edu2Tag2: string;
    edu3Time: string;
    edu3School: string;
    edu3Sub: string;
    edu3Desc: string;
    edu3Tag1: string;
    edu3Tag2: string;
    edu4Time: string;
    edu4School: string;
    edu4Sub: string;
    edu4Desc: string;
    edu4Tag1: string;
    expTitle: string;
    exp1Time: string;
    exp1Status: string;
    exp1Title: string;
    exp1Sub: string;
    exp1Desc: string;
    exp2Time: string;
    exp2Title: string;
    exp2Sub: string;
    exp2Desc: string;
    exp3Time: string;
    exp3Title: string;
    exp3Sub: string;
    exp3Desc: string;
    exp4Time: string;
    exp4Title: string;
    exp4Sub: string;
    exp4Desc: string;
    certsTitle: string;
    cert1Name: string;
    cert1Issuer: string;
    cert2Name: string;
    cert2Issuer: string;
    skillsTitle: string;
    techSkillsTitle: string;
    profSkillsTitle: string;
    lvlTop1: string;
    lvlTop2: string;
    langOther: string;
    contactTitle: string;
    contactFormTitle: string;
    phName: string;
    phEmail: string;
    phMsg: string;
    btnSendForm: string;
    navHome: string;
    navProject: string;
    navAbout: string;
    navResume: string;
    navSkills: string;
    navContact: string;
    chatTitle: string;
    chatWelcome: string;
    justNow: string;
    chipEdu: string;
    chipSkills: string;
    chipProjects: string;
    chipContact: string;
    chatPlaceholder: string;
    footerText: string;
}

export type TranslationKey = keyof TranslationMap;
