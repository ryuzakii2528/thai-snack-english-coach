/**
 * Snack English Coach — Street-food English content & Thai phonetic readings
 * Clean browser ES module exporting SNACKS, PHRASE_CATEGORIES, and ROLEPLAY_SCENARIOS.
 */

export const SNACKS = [
  {
    id: "khao-mao",
    thaiName: "ข้าวเม่าทอด",
    englishName: "Fried banana coated with crispy rice",
    thaiReading: "ฟรายด์ บะ-นา-น่า โคท-เท็ด วิธ คริส-ปี้ ไรซ์",
    englishDesc:
      "Sweet ripe banana wrapped in caramelized pounded young rice and deep-fried until golden and crunchy.",
    descThaiReading:
      "สวีท ไรพ์ บะ-นา-น่า แรพท์ อิน คา-รา-เมล-ไลซ์ พาวน์-เด็ด ยัง ไรซ์ แอนด์ ดีพ-ฟรายด์ อัน-ทิล โกล-เด้น แอนด์ ครัน-ชี่",
    thaiDesc:
      "กล้วยไข่สุกหวานหอมหุ้มข้าวเม่ากวนมะพร้าว ทอดจนเหลืองกรอบนอกนุ่มใน",
    ingredients: [
      { th: "กล้วยไข่สุก", en: "Ripe sweet banana" },
      { th: "ข้าวเม่า", en: "Pounded young green rice" },
      { th: "มะพร้าวขูด", en: "Grated coconut" },
      { th: "น้ำตาลและกะทิ", en: "Sugar & coconut milk" },
    ],
    tastePitch: {
      en: "Sweet banana inside, super crispy toasted rice outside — tourists love it!",
      thaiReading:
        "สวีท บะ-นา-น่า อิน-ไซด์, ซู-เปอร์ คริส-ปี้ โทส-เท็ด ไรซ์ เอาท์-ไซด์ — ทัวร์-ริสท์ เลิฟ อิท!",
      th: "ข้างในเป็นกล้วยหวานนุ่ม ข้างนอกเป็นข้าวเม่าทอดกรอบหอม นักท่องเที่ยวชอบมากเลยค่ะ",
    },
    samplePrice: "20 baht / bag",
    emoji: "🍌",
    accentColor: "#D97706",
  },
  {
    id: "dok-don",
    thaiName: "ขนมดอกโดน",
    englishName: "Southern Thai sweet coconut pancake",
    thaiReading: "ซัท-เทิร์น ไทย สวีท โค-โค่-นัท แพน-เค้ก",
    englishDesc:
      "A fragrant Southern Thai rice-flour pancake pan-grilled until lightly crisp around the edges and topped with sweet shredded coconut.",
    descThaiReading:
      "อะ เฟร-แกรนท์ ซัท-เทิร์น ไทย ไรซ์-ฟลาว-เออร์ แพน-เค้ก แพน-กริลด์ อัน-ทิล ไลท์-ลี่ คริสพ์ อะ-ราวด์ ดิ เอด-เจส แอนด์ ท็อปท์ วิธ สวีท ชเรด-เด็ด โค-โค่-นัท",
    thaiDesc:
      "ขนมพื้นบ้านปักษ์ใต้ แป้งข้าวเจ้าหอมกะทิ จี่ร้อนๆ ขอบกรอบนิดๆ โรยมะพร้าวทึนทึก",
    ingredients: [
      { th: "แป้งข้าวเจ้า", en: "Rice flour" },
      { th: "น้ำกะทิสด", en: "Fresh coconut milk" },
      { th: "มะพร้าวทึนทึกขูด", en: "Shredded young coconut" },
      { th: "น้ำตาลและเกลือเล็กน้อย", en: "Sugar & a pinch of salt" },
    ],
    tastePitch: {
      en: "Warm, soft, and fragrant with fresh coconut — a rare Southern Thai local snack!",
      thaiReading:
        "วอร์ม, ซอฟท์, แอนด์ เฟร-แกรนท์ วิธ เฟรช โค-โค่-นัท — อะ แรร์ ซัท-เทิร์น ไทย โล-เคิล สแน็ค!",
      th: "นุ่มอุ่นหอมมะพร้าวสด เป็นขนมพื้นบ้านภาคใต้หากินยากค่ะ",
    },
    samplePrice: "20 baht / bag",
    emoji: "🥞",
    accentColor: "#EA580C",
  },
  {
    id: "hua-man",
    thaiName: "หัวมันกวนทอด",
    englishName: "Fried sweet cassava balls",
    thaiReading: "ฟรายด์ สวีท แคส-ซา-ว่า บอลส์",
    englishDesc:
      "Made from grated cassava, coconut milk, and sugar, then deep-fried.",
    descThaiReading:
      "เมด ฟรอม เกรท-เท็ด แคส-ซา-ว่า, โค-โค่-นัท มิลค์, แอนด์ ชู-การ์, เด็น ดีพ-ฟรายด์",
    thaiDesc:
      "มันสำปะหลังขูดกวนกับกะทิและน้ำตาลจนหอมมัน ปั้นเป็นลูกแล้วทอดจนกรอบนอกนุ่มหนึบ",
    ingredients: [
      { th: "หัวมันสำปะหลังขูด", en: "Grated cassava root" },
      { th: "กะทิสด", en: "Coconut milk" },
      { th: "น้ำตาลทราย", en: "Sugar" },
      { th: "แป้งชุบทอด", en: "Light crispy batter" },
    ],
    tastePitch: {
      en: "Chewy and creamy inside with a light crispy crust — naturally dairy-free!",
      thaiReading:
        "ชิว-วี่ แอนด์ ครีม-มี่ อิน-ไซด์ วิธ อะ ไลท์ คริส-ปี้ ครัสท์ — แนท-เชอ-รัล-ลี่ แด-รี่-ฟรี!",
      th: "ข้างในหนึบหนับหอมมันกะทิ ข้างนอกกรอบบาง ไม่มีนมวัวค่ะ",
    },
    samplePrice: "20 baht / bag",
    emoji: "🍠",
    accentColor: "#B45309",
  },
  {
    id: "khao-niao-kuan",
    thaiName: "ข้าวเหนียวขาวและข้าวเหนียวดำกวนทอด",
    englishName: "Fried sweet sticky rice cakes, white and black",
    thaiReading: "ฟรายด์ สวีท สติ๊ก-กี้ ไรซ์ เค้กส์, ไวท์ แอนด์ แบล็ค",
    englishDesc:
      "White and black sticky rice slow-stirred with rich coconut milk and palm sugar, then battered and fried to a crisp.",
    descThaiReading:
      "ไวท์ แอนด์ แบล็ค สติ๊ก-กี้ ไรซ์ สโลว์-สเตอร์ด วิธ ริช โค-โค่-นัท มิลค์ แอนด์ ปาล์ม ชู-การ์, เด็น แบท-เทอร์ด แอนด์ ฟรายด์ ทู อะ คริสพ์",
    thaiDesc:
      "ข้าวเหนียวขาวและข้าวเหนียวดำกวนกับกะทิและน้ำตาลจนเหนียวนุ่ม นำมาชุบแป้งทอดกรอบ",
    ingredients: [
      { th: "ข้าวเหนียวขาว", en: "White sticky rice" },
      { th: "ข้าวเหนียวดำ", en: "Black sticky rice" },
      { th: "กะทิและน้ำตาลโตนด", en: "Coconut milk & palm sugar" },
      { th: "แป้งชุบทอดและงา", en: "Crispy batter & sesame" },
    ],
    tastePitch: {
      en: "Rich, chewy sticky rice with a nutty black-rice aroma — great with coffee or tea!",
      thaiReading:
        "ริช, ชิว-วี่ สติ๊ก-กี้ ไรซ์ วิธ อะ นัท-ตี้ แบล็ค-ไรซ์ อะ-โร-ม่า — เกรท วิธ คอฟ-ฟี่ ออร์ ที!",
      th: "เหนียวนุ่มหอมมันกะทิ ข้าวเหนียวดำหอมคล้ายถั่ว กินคู่กาแฟหรือชาอร่อยมากค่ะ",
    },
    samplePrice: "20 baht / bag",
    emoji: "🍙",
    accentColor: "#7C2D12",
  },
  {
    id: "khanom-mod",
    thaiName: "ขนมมดทอด",
    englishName: "Crispy fried sweet rice balls with mung bean filling",
    thaiReading: "คริส-ปี้ ฟรายด์ สวีท ไรซ์ บอลส์ วิธ มัง บีน ฟิล-ลิ่ง",
    englishDesc:
      "Crispy golden glutinous rice balls fried light and crunchy. Stuffed with sweet yellow split mung beans.",
    descThaiReading:
      "คริส-ปี้ โกล-เด้น กลู-ทิ-นัส ไรซ์ บอลส์ ฟรายด์ ไลท์ แอนด์ ครัน-ชี่. สตัฟท์ วิธ สวีท เยล-โล่ สปลิท มัง บีนส์",
    thaiDesc:
      "ขนมแป้งข้าวเหนียวปั้นลูกกลมทอดจนพองกรอบ สอดไส้ถั่วเขียวซีกกวนหวานละมุน",
    ingredients: [
      { th: "แป้งข้าวเหนียว", en: "Glutinous rice flour" },
      { th: "ถั่วเขียวซีกกวน", en: "Sweet yellow split mung beans" },
      { th: "น้ำตาลและกะทิ", en: "Sugar & coconut milk" },
      { th: "งาขาว (โรยบางๆ)", en: "Light sesame coating" },
    ],
    tastePitch: {
      en: "Bite-sized, super crunchy shell with smooth sweet bean paste inside — easy to snack on!",
      thaiReading:
        "ไบท์-ไซซ์, ซู-เปอร์ ครัน-ชี่ เชลล์ วิธ สมูธ สวีท บีน เพสท์ อิน-ไซด์ — อี-ซี่ ทู สแน็ค ออน!",
      th: "พอดีคำ แป้งข้างนอกกรอบมาก ไส้ถั่วกวนข้างในเนียนหวาน กินเพลินค่ะ",
    },
    samplePrice: "20 baht / bag",
    emoji: "🍡",
    accentColor: "#CA8A04",
  },
];

export const PHRASE_CATEGORIES = [
  {
    id: "out-of-stock",
    titleTh: "ของหมด / มีคนจองแล้ว",
    titleEn: "Sold Out & Reserved",
    icon: "⏳",
    phrases: [
      {
        id: "oos-reserved",
        en: "Sorry, this one is already reserved.",
        thaiReading: "ซอร์-รี่, ดิส วัน อิส ออล-เร-ดี้ รี-เซิร์ฟด์",
        th: "ขอโทษนะคะ อันนี้มีคนจองไว้แล้วค่ะ",
        tipTh: "ยิ้มพร้อมผายมือไปที่ถุงอื่นที่หยิบได้ เพื่อไม่ให้ลูกค้าตกใจ",
      },
      {
        id: "oos-another-customer",
        en: "This bag is for another customer.",
        thaiReading: "ดิส แบ็ก อิส ฟอร์ อะ-นัท-เธอร์ คัส-โต-เมอร์",
        th: "ถุงนี้ของลูกค้าอีกท่านหนึ่งนะคะ",
        tipTh: "ใช้ตอนลูกค้าเอื้อมมือจะหยิบถุงที่จัดไว้ให้คนสั่งล่วงหน้า",
      },
      {
        id: "oos-fresh-batch",
        en: "I'm frying a fresh batch, please wait 5 minutes.",
        thaiReading: "แอม ฟราย-อิ่ง อะ เฟรช แบทช์, พลีส เวท ไฟว์ มิ-นิทส์",
        th: "กำลังทอดกระทะใหม่อยู่ค่ะ รอประมาณ 5 นาทีนะคะ",
        tipTh: "ชูนิ้ว 5 นิ้วประกอบ จะช่วยให้ต่างชาติเข้าใจเวลาทันที",
      },
      {
        id: "oos-sold-out",
        en: "Sorry, this one is sold out for today.",
        thaiReading: "ซอร์-รี่, ดิส วัน อิส โซลด์ เอาท์ ฟอร์ ทู-เดย์",
        th: "ขอโทษนะคะ อย่างนี้หมดแล้วสำหรับวันนี้ค่ะ",
        tipTh: "ต่อด้วยแนะนำขนมอย่างอื่นที่ยังเหลืออยู่ เช่น Try this one!",
      },
      {
        id: "oos-almost-ready",
        en: "Almost ready! It's hot fresh from the pan.",
        thaiReading: "ออล-โมสท์ เร-ดี้! อิทส์ ฮอท เฟรช ฟรอม เดอะ แพน",
        th: "ใกล้สุกแล้วค่ะ ร้อนๆ ขึ้นจากกระทะเลย",
        tipTh: "พูดตอนใกล้ตักขนมขึ้น ช่วยให้ลูกค้ารออย่างมีความสุข",
      },
    ],
  },
  {
    id: "buying-selling",
    titleTh: "ถามตอบซื้อขาย",
    titleEn: "Buying & Selling",
    icon: "🛍️",
    phrases: [
      {
        id: "bs-try-piece",
        en: "Would you like to try a piece?",
        thaiReading: "วูด ยู ไลค์ ทู ทราย อะ พีซ?",
        th: "อยากลองชิมสักชิ้นไหมคะ?",
        tipTh: "ยื่นไม้จิ้มชิ้นชิมให้พร้อมรอยยิ้ม นักท่องเที่ยวชิมแล้วมักจะซื้อต่อ",
      },
      {
        id: "bs-price-bag",
        en: "It's 20 baht per bag.",
        thaiReading: "อิทส์ ทเวน-ตี้ บาท เพอร์ แบ็ก",
        th: "ถุงละ 20 บาทค่ะ",
        tipTh: "พูดช้าๆ ชัดๆ ตรงคำว่า ทเวน-ตี้ (20) หรือชูป้ายราคาช่วย",
      },
      {
        id: "bs-how-many",
        en: "How many bags would you like?",
        thaiReading: "ฮาว เม-นี่ แบ็กส์ วูด ยู ไลค์?",
        th: "รับกี่ถุงดีคะ?",
        tipTh: "ชูถุงขนมขึ้นพร้อมถาม เพื่อให้เข้าใจตรงกันว่านับเป็นถุง",
      },
      {
        id: "bs-mix-bag",
        en: "You can mix different snacks in one bag.",
        thaiReading: "ยู แคน มิกซ์ ดิฟ-เฟอ-เรนท์ สแน็คส์ อิน วัน แบ็ก",
        th: "รวมหลายๆ อย่างในถุงเดียวกันได้นะคะ",
        tipTh: "นักท่องเที่ยวชอบมากเพราะได้ลองชิมครบทั้ง 5 อย่าง",
      },
      {
        id: "bs-payment",
        en: "Cash or Thai QR scan is okay.",
        thaiReading: "แคช ออร์ ไทย คิว-อาร์ สแกน อิส โอ-เค",
        th: "จ่ายเงินสดหรือสแกนคิวอาร์ก็ได้ค่ะ",
        tipTh: "ชี้ไปที่ป้าย QR พร้อมเพย์ตอนพูดคำว่า QR scan",
      },
      {
        id: "bs-thank-you",
        en: "Thank you so much! Enjoy your snacks.",
        thaiReading: "แธงก์ ยู โซ มัช! เอ็น-จอย ยัวร์ สแน็คส์",
        th: "ขอบคุณมากนะคะ ทานให้อร่อยค่ะ",
        tipTh: "ส่งถุงด้วยสองมือพร้อมรอยยิ้ม สร้างความประทับใจให้ลูกค้า",
      },
    ],
  },
  {
    id: "taste-texture",
    titleTh: "อธิบายรสชาติ",
    titleEn: "Taste & Texture",
    icon: "✨",
    phrases: [
      {
        id: "tt-crispy-soft",
        en: "Crispy outside, soft and sweet inside.",
        thaiReading: "คริส-ปี้ เอาท์-ไซด์, ซอฟท์ แอนด์ สวีท อิน-ไซด์",
        th: "ข้างนอกกรอบ ข้างในนุ่มและหวานค่ะ",
        tipTh: "ประโยคเด็ดที่ใช้ได้กับขนมทอดเกือบทุกอย่างในร้าน",
      },
      {
        id: "tt-not-too-sweet",
        en: "It's not too sweet, very fragrant with coconut.",
        thaiReading: "อิทส์ น็อท ทู สวีท, เว-รี่ เฟร-แกรนท์ วิธ โค-โค่-นัท",
        th: "หวานกำลังดีไม่หวานจัด หอมมะพร้าวมากค่ะ",
        tipTh: "ฝรั่งหลายคนกลัวขนมหวานเกินไป คำว่า not too sweet ช่วยให้ตัดสินใจง่ายขึ้น",
      },
      {
        id: "tt-fresh-warm",
        en: "Freshly fried, still warm and crunchy!",
        thaiReading: "เฟรช-ลี่ ฟรายด์, สติล วอร์ม แอนด์ ครัน-ชี่!",
        th: "เพิ่งทอดเสร็จใหม่ๆ ยังอุ่นและกรอบอยู่เลยค่ะ",
        tipTh: "ใช้เชิญชวนลูกค้าที่เดินผ่านหน้าร้านตอนเพิ่งตักขนมขึ้น",
      },
      {
        id: "tt-vegan-coconut",
        en: "No egg, no dairy — made with coconut milk.",
        thaiReading: "โน เอ้ก, โน แด-รี่ — เมด วิธ โค-โค่-นัท มิลค์",
        th: "ไม่ใส่ไข่ ไม่มีนมวัว ทำจากกะทิแท้ค่ะ",
        tipTh: "ช่วยลูกค้าสายวีแกนหรือคนแพ้นมวัวและไข่ให้มั่นใจในการซื้อ",
      },
    ],
  },
];

export const ROLEPLAY_SCENARIOS = [
  {
    id: "curious-what-is-this",
    titleTh: "ลูกค้าสงสัย: อันนี้คือขนมอะไร?",
    badgeTh: "แนะนำขนม",
    customerOpeningEn:
      "Excuse me! These round golden balls and flat coconut pancakes look delicious. What are they made of?",
    customerOpeningTh:
      "ขอโทษครับ! ลูกกลมๆ สีทอง (หัวมันกวนทอด) กับแผ่นมะพร้าว (ขนมดอกโดน) ดูน่ากินมาก ทำมาจากอะไรเหรอครับ?",
    hintTh:
      "อธิบายว่า หัวมันกวนทอดทำจากมันสำปะหลังขูด กะทิ และน้ำตาล (grated cassava, coconut milk, and sugar) ส่วนขนมดอกโดนคือ Southern Thai sweet coconut pancake",
    suggestedReplyEn:
      "The round ones are fried sweet cassava balls — made from grated cassava, coconut milk, and sugar, then deep-fried. And the flat ones are Southern Thai sweet coconut pancakes! Would you like to try a piece?",
  },
  {
    id: "reserved-bag",
    titleTh: "ลูกค้าจะหยิบถุงที่มีคนจองแล้ว",
    badgeTh: "ของจอง / รอทอด",
    customerOpeningEn: "Oh, I'll take this bag right here! How much is it?",
    customerOpeningTh: "อ้อ ผมเอาถุงตรงนี้เลยครับ! ราคาเท่าไหร่เหรอ?",
    hintTh:
      "แจ้งลูกค้าอย่างสุภาพว่าถุงนี้มีคนจองแล้ว (already reserved) เป็นของลูกค้าอีกท่าน และกำลังทอดกระทะใหม่ให้รอ 5 นาที",
    suggestedReplyEn:
      "Sorry, this one is already reserved. This bag is for another customer. I'm frying a fresh batch, please wait 5 minutes — it's 20 baht per bag!",
  },
  {
    id: "price-and-mix",
    titleTh: "ลูกค้าถามราคาและอยากชิมรวมหลายอย่าง",
    badgeTh: "ซื้อขาย / คละถุง",
    customerOpeningEn:
      "Everything smells amazing! How much is one bag, and can I try different snacks together?",
    customerOpeningTh:
      "ทุกอย่างหอมมากเลย! ถุงละเท่าไหร่คะ แล้วขอคละขนมหลายๆ อย่างรวมกันได้ไหม?",
    hintTh:
      "บอกราคาถุงละ 20 บาท (20 baht per bag) แจ้งว่าคละรวมในถุงเดียวได้ ชวนลองชิม แล้วถามว่าจะรับกี่ถุง",
    suggestedReplyEn:
      "It's 20 baht per bag, and yes, you can mix different snacks in one bag! Would you like to try a piece first? How many bags would you like?",
  },
  {
    id: "taste-sweetness",
    titleTh: "ลูกค้าถามรสชาติข้าวเม่าทอดกับขนมมดทอด",
    badgeTh: "อธิบายรสชาติ",
    customerOpeningEn:
      "Are the fried banana and these little crispy balls very sweet? What's inside the small round ones?",
    customerOpeningTh:
      "กล้วยทอดข้าวเม่ากับลูกกลมๆ เล็กๆ นี่หวานมากไหมครับ? แล้วข้างในลูกกลมเล็ก (ขนมมดทอด) เป็นไส้อะไร?",
    hintTh:
      "บอกลูกค้าว่าไม่หวานจัด กรอบนอกนุ่มใน (crispy outside, soft and sweet inside) ข้าวเม่าทอดหุ้มข้าวเม่ากรอบ ส่วนขนมมดทอดไส้ถั่วเขียวซีกกวน (sweet yellow split mung beans)",
    suggestedReplyEn:
      "They're not too sweet — crispy outside, soft and sweet inside! The banana one is coated with crispy rice, and the little balls are stuffed with sweet yellow split mung beans.",
  },
];
