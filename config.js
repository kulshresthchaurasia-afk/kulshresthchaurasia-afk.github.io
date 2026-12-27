/* ============================================================
   EDIT THIS FILE ONLY. Everything on the site comes from here.
   Keep the quotes and commas. Save, then refresh the page.
   ============================================================ */
const SITE = {
  name: "Kulshresth Chaurasia",

  // Contact. Leave "" for anything you don't want to show.
  whatsapp: "918103879231",   // country code + number, digits only, e.g. "91XXXXXXXXXX"
  email: "",
  instagram: "https://www.instagram.com/kulmation/",  // full link
  youtube: "",    // full link
  city: "",

  // Each film uses its id to find three files:
  //   videos/ID.mp4 (full video), previews/ID.mp4 (5 second silent loop), images/ID.jpg (still)
  // Add  drive: "FILE_ID"  or  link: "https://youtu.be/..."  to play it from there instead.
  films: [
    { id: "khushbu",    title: "Khushbu & Devendra",  kind: "Wedding trailer",   time: "4:35" },
    { id: "sakshi",     title: "Sakshi & Shivansh",   kind: "Full wedding film", time: "14:42", drive: "1U2nPcIKiJBjZM2RDG-WLMR5uFZbjzZVj" },
    { id: "anika",      title: "Anika & Pranay",      kind: "Wedding teaser",    time: "1:05" },
    { id: "manikafilm", title: "Manika & Anmol",      kind: "Full wedding film", time: "15:31", drive: "195nnhrXr5C1o4W-UtisNVW-PfcDH0R-9" },
    { id: "juili",      title: "Juili & Sagar",       kind: "Wedding teaser",    time: "2:30" },
    { id: "ishapre",    title: "Isha",                kind: "Pre-wedding film",  time: "3:10" }
  ],
  reels: [
    { id: "vaishalicouple", title: "Vaishali & Sandarbh", kind: "Couple reel",   time: "1:07" },
    { id: "chinwed",        title: "Chinmayi",            kind: "Wedding reel",  time: "0:57" },
    { id: "w001",           title: "Haldi",               kind: "Vertical reel", time: "0:29", tall: true },
    { id: "pearl",          title: "Pearl & Samarth",     kind: "Sangeet reel",  time: "0:41" },
    { id: "chinhaldi",      title: "Chinmayi",            kind: "Haldi reel",    time: "0:45" },
    { id: "grusha",         title: "Grusha & Sarvesh",    kind: "Sangeet reel",  time: "0:42" },
    { id: "smiriti",        title: "Smiriti & Yash",      kind: "Carnival reel", time: "0:38" },
    { id: "nehamartand",    title: "Neha & Martand",      kind: "Wedding reel",  time: "0:48" }
  ],
  other: [
    { id: "preview1", title: "Podcast clip",       kind: "Captions and graphics", time: "0:56", tall: true },
    { id: "vfx",      title: "Scooter VFX",        kind: "Visual effects",   time: "0:13", tall: true },
    { id: "birthday", title: "50th birthday film", kind: "Event film",       time: "4:05" },
    { id: "garba23",  title: "Garba night",        kind: "Festival reel",    time: "0:31", tall: true }
  ],

  // News videos play from YouTube, so each needs only a link and a still: images/ID.jpg
  news: [
    { id: "phulera",   title: "The real Phulera village",       kind: "Raj Express Original", time: "15:53", role: "Camera by me", link: "https://youtu.be/MT6qaO4ZIV8" },
    { id: "aishbagh",  title: "Aishbagh after the demolition",  kind: "Ground report",        time: "12:47", role: "Edited by me", link: "https://youtu.be/8C64rdHS0WM" },
    { id: "jamuniya",  title: "Jamuniya Johar village",         kind: "Documentary",          time: "13:22", role: "Colour grade by me", link: "https://youtu.be/lW1Pt-a0hvw" },
    { id: "hilljam",   title: "Hill station traffic jams",      kind: "Explainer",            time: "4:35",  role: "Edited by me", link: "https://youtu.be/iy5murPSA2Y" },
    { id: "bhopaljam", title: "Who is behind Bhopal’s jams?",   kind: "Ground report",        time: "12:32", role: "Camera and edit by me", link: "https://youtu.be/OcrzQMB4MWo" }
  ],

  // The videos that circle around you near the top: 8 ids from the lists above
  circle: ["bhopaljam", "khushbu", "preview1", "hilljam", "vaishalicouple", "vfx", "aishbagh", "birthday"],

  // Shots in previews/opening.mp4: [moment, start second, length]
  shots: [["Haldi",0,2.8],["Haldi",2.8,1.367],["Haldi",4.167,1.467],["Sangeet",5.633,1.5],["Sangeet",7.133,1.166],["Sangeet",8.299,0.8],["Sangeet",9.099,1.2],["Entry",10.299,1.166],["Entry",11.465,0.533],["Varmala",11.999,1.433],["Varmala",13.432,1.533],["Wedding",14.965,1.7],["Wedding",16.665,1.367],["Finale",18.032,1.6],["Finale",19.632,2.867]]
};
