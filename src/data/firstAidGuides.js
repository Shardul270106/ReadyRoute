export const FIRST_AID_GUIDES = [
  {
    id: 'not_breathing',
    hasCprBeat: true,
    badge: { en: 'Not breathing', hi: 'सांस नहीं ले रहे', mr: 'श्वास घेत नाहीत' },
    title: {
      en: 'Not breathing: start CPR',
      hi: 'सांस नहीं चल रही: CPR शुरू करें',
      mr: 'श्वास घेत नाहीत: CPR सुरू करा',
    },
    steps: {
      en: [
        'Lay the person on their back on a firm, flat surface.',
        'Place the heel of one hand in the center of the chest, other hand on top, fingers interlocked.',
        'Push hard and fast about 5 cm deep at 100–120 pushes per minute. Use the CPR beat.',
        'Let the chest rise completely between pushes. Do not stop unless they breathe normally or help arrives.',
        'If another bystander is present, switch compressors every 2 minutes to avoid fatigue.',
      ],
      hi: [
        'व्यक्ति को सख्त और समतल सतह पर पीठ के बल सीधा लिटाएँ।',
        'एक हाथ की हथेली छाती के बीच में रखें, दूसरा हाथ ऊपर रखकर उँगलियाँ फँसाएँ।',
        '100–120 प्रति मिनट की गति से लगभग 5 सेमी गहरा ज़ोर से दबाएँ। CPR बीट का उपयोग करें।',
        'हर दबाव के बाद छाती को पूरी तरह ऊपर आने दें। सांस चलने या 108 दल आने तक न रुकें।',
        'यदि कोई और मददगार पास है, तो थकान से बचने के लिए हर 2 मिनट में बारी बदलें।',
      ],
      mr: [
        'व्यक्तीला कठीण आणि सपाट पृष्ठभागावर पाठीवर झोपवा.',
        'एका हाताचा तळवा छातीच्या मध्यभागी ठेवा आणि दुसरा हात त्यावर ठेवून बोटे गुंफवा.',
        'मिनिटाला 100–120 वेगाने सुमारे 5 सेमी खोल जोरात दाबा. CPR बीट वापरा.',
        'प्रत्येक दाबानंतर छाती पूर्ण वर येऊ द्या. श्वास येईपर्यंत किंवा 108 येईपर्यंत थांबू नका.',
        'जवळ कोणी मदतनीस असल्यास थकवा टाळण्यासाठी दर 2 मिनिटांनी बदल करा.',
      ],
    },
  },
  {
    id: 'recovery',
    hasCprBeat: false,
    badge: { en: 'Not responding but breathing', hi: 'बेहोश पर सांस चल रही', mr: 'बेशुद्ध पण श्वास सुरू' },
    title: {
      en: 'Not responding but breathing: recovery position',
      hi: 'प्रतिक्रिया नहीं पर सांस चल रही: रिकवरी पोजीशन',
      mr: 'प्रतिसाद नाही पण श्वास सुरू: रिकव्हरी पोझिशन',
    },
    steps: {
      en: [
        'Check again: is the chest moving? Can you feel breath on your cheek? If not, start CPR.',
        'Kneel beside them. Place the arm nearest you at a right angle to their body.',
        'Bring their far hand across their chest and hold the back of it against their near cheek.',
        'Pull their far knee up and gently roll them onto their side toward you.',
        'Tilt their head slightly back so the airway stays open until the 108 ambulance arrives.',
      ],
      hi: [
        'दोबारा जाँचें: क्या छाती हिल रही है? गाल पर सांस महसूस हो रही है? नहीं तो CPR शुरू करें।',
        'पास घुटनों के बल बैठें। पास वाले हाथ को शरीर से समकोण पर रखें।',
        'दूसरा हाथ छाती के पार लाकर पास वाले गाल के नीचे सहारे के लिए रखें।',
        'दूर वाले घुटने को मोड़ें और व्यक्ति को धीरे से अपनी ओर करवट दिलाएँ।',
        'सिर को थोड़ा पीछे झुकाएँ ताकि 108 एम्बुलेंस आने तक श्वास नली खुली रहे।',
      ],
      mr: [
        'पुन्हा तपासा: छाती हलते का? गालावर श्वास जाणवतो का? नसल्यास CPR सुरू करा.',
        'शेजारी गुडघ्यावर बसा. जवळचा हात शरीराशी काटकोनात ठेवा.',
        'दुसरा हात छातीवरून आणून जवळच्या गालाखाली आधार द्या.',
        'दूरचा गुडघा वर वाकवून व्यक्तीला हळूवारपणे आपल्या बाजूला कुशीवर वळवा.',
        '108 रुग्णवाहिका येईपर्यंत श्वसनमार्ग मोकळा राहण्यासाठी डोके किंचित मागे कलते ठेवा.',
      ],
    },
  },
  {
    id: 'bleeding',
    hasCprBeat: false,
    badge: { en: 'Heavy bleeding', hi: 'तेज़ रक्तस्राव', mr: 'तीव्र रक्तस्राव' },
    title: {
      en: 'Heavy bleeding: firm direct pressure',
      hi: 'तेज़ खून बहना: सीधा और मज़बूत दबाव',
      mr: 'तीव्र रक्तस्राव: थेट दाब द्या',
    },
    steps: {
      en: [
        'Use a clean cloth, gauze, or folded garment and press firmly directly onto the wound.',
        'Keep steady pressure with both hands. Do not lift the cloth to check if bleeding stopped.',
        'If blood soaks through, place a fresh cloth on top without removing the first layer.',
        'Keep the injured person lying flat and still while waiting for the 108 crew.',
      ],
      hi: [
        'साफ कपड़ा या पट्टी लेकर सीधे घाव पर मज़बूती से दबाएँ।',
        'दोनों हाथों से लगातार दबाव बनाए रखें। खून रुका या नहीं यह देखने के लिए कपड़ा न हटाएँ।',
        'यदि कपड़ा भीग जाए, तो पहला कपड़ा हटाए बिना ऊपर दूसरा साफ कपड़ा रखें।',
        '108 दल के आने तक घायल व्यक्ति को शांत और सीधा लेटाकर रखें।',
      ],
      mr: [
        'स्वच्छ कापड किंवा पट्टी घेऊन जखमेवर थेट घट्ट दाब द्या.',
        'दोन्ही हातांनी स्थिर दाब ठेवा. रक्त थांबले का हे पाहण्यासाठी कापड उचलू नका.',
        'कापड भिजल्यास पहिले कापड न काढता त्यावर दुसरे स्वच्छ कापड ठेवा.',
        '108 पथक येईपर्यंत जखमी व्यक्तीला शांत आणि सरळ झोपवून ठेवा.',
      ],
    },
  },
  {
    id: 'burns',
    hasCprBeat: false,
    badge: { en: 'Burns', hi: 'जलना', mr: 'भाजणे' },
    title: {
      en: 'Burns: cool with clean water',
      hi: 'जलने पर: साफ ठंडे पानी से ठंडा करें',
      mr: 'भाजल्यावर: स्वच्छ पाण्याने थंड करा',
    },
    steps: {
      en: [
        'Move the person away from the fire, heat, or electrical source. Make sure you are safe first.',
        'Cool the burn gently under cool running water for 10 to 20 minutes. Never use ice or toothpaste.',
        'Remove rings, watches, or tight clothing near the burn unless stuck to the skin.',
        'Cover loosely with a clean non-fluffy cloth or sterile cling wrap until ambulance arrival.',
      ],
      hi: [
        'व्यक्ति को आग, गर्मी या बिजली के स्रोत से सुरक्षित दूर ले जाएँ। पहले अपनी सुरक्षा सुनिश्चित करें।',
        'जले हुए हिस्से पर 10 से 20 मिनट तक सामान्य ठंडा पानी डालें। बर्फ, तेल या टूथपेस्ट न लगाएँ।',
        'जलने के पास की अंगूठी, घड़ी या तंग कपड़े उतार दें, पर चिपके कपड़े न खींचें।',
        'एम्बुलेंस आने तक साफ, मुलायम सूती कपड़े से हल्के से ढक दें।',
      ],
      mr: [
        'व्यक्तीला आग, उष्णता किंवा विजेच्या स्रोतापासून सुरक्षित दूर न्या. आधी स्वतःची सुरक्षितता पहा.',
        'भाजलेल्या भागावर 10 ते 20 मिनिटे थंड वाहते पाणी सोडा. बर्फ किंवा टूथपेस्ट लावू नका.',
        'भाजलेल्या भागाजवळील अंगठी, घड्याळ किंवा घट्ट कपडे काढा; चिकटलेले कपडे ओढू नका.',
        'रुग्णवाहिका येईपर्यंत स्वच्छ, मऊ कापडाने हलकेच झाकून ठेवा.',
      ],
    },
  },
  {
    id: 'chest_pain',
    hasCprBeat: false,
    badge: { en: 'Chest pain', hi: 'सीने में दर्द', mr: 'छातीत दुखणे' },
    title: {
      en: 'Chest pain: rest and monitor',
      hi: 'सीने में दर्द: आराम और निगरानी',
      mr: 'छातीत दुखणे: विश्रांती व लक्ष ठेवा',
    },
    steps: {
      en: [
        'Help the person sit upright or half-sitting with knees bent and back supported.',
        'Loosen tight collars, ties, or waistbands. Keep them calm and do not let them walk around.',
        'Do not give food or water. If they stop breathing or collapse, begin CPR immediately.',
      ],
      hi: [
        'व्यक्ति को सहारे के साथ आराम से बैठाएँ और घुटने हल्के मोड़कर रखें।',
        'कॉलर, टाई या तंग बेल्ट ढीला करें। उन्हें शांत रखें और चलने न दें।',
        'खाने या पीने को कुछ न दें। यदि वे बेहोश हों और सांस रुक जाए, तो तुरंत CPR शुरू करें।',
      ],
      mr: [
        'व्यक्तीला आधाराने आरामात बसवा आणि गुडघे किंचित वाकलेले ठेवा.',
        'कॉलर किंवा घट्ट बेल्ट सैल करा. त्यांना शांत ठेवा आणि चालू देऊ नका.',
        'खाण्यास किंवा पिण्यास काही देऊ नका. श्वास थांबल्यास ताबडतोब CPR सुरू करा.',
      ],
    },
  },
  {
    id: 'pregnancy',
    hasCprBeat: false,
    badge: { en: 'Pregnancy', hi: 'गर्भावस्था', mr: 'गर्भावस्था' },
    title: {
      en: 'Pregnancy emergency: left-side support',
      hi: 'गर्भावस्था आपातकाल: बाईं करवट सहारा',
      mr: 'गर्भावस्था आपत्काल: डाव्या कुशीवर आधार',
    },
    steps: {
      en: [
        'Help the woman lie slightly tilted onto her left side to keep blood flow steady.',
        'Keep her warm and calm with clean cloths ready; do not pull or push during contractions.',
        'Watch breathing and consciousness while the 108 ambulance routes to the nearest hospital.',
      ],
      hi: [
        'महिला को धीरे से बाईं करवट के सहारे लेटाएँ ताकि रक्त प्रवाह ठीक बना रहे।',
        'उन्हें शांत व आरामदायक रखें और साफ कपड़े पास रखें।',
        '108 एम्बुलेंस पहुँचने तक सांस और होश पर लगातार ध्यान दें।',
      ],
      mr: [
        'महिलेला हळुवारपणे डाव्या कुशीवर झोपवा जेणेकरून रक्तप्रवाह सुरळीत राहील.',
        'त्यांना शांत आणि उबदार ठेवा; स्वच्छ कापड जवळ ठेवा.',
        '108 रुग्णवाहिका येईपर्यंत श्वास व शुद्धीवर लक्ष ठेवा.',
      ],
    },
  },
]
