export const LANGS = ['hi', 'en'] as const
export type Lang = (typeof LANGS)[number]

/** Hindi is the source table. English must have exactly the same keys (checked by the type and a test). */
const hi = {
  'chat.name': 'मोलतोल',
  'chat.online': 'ऑनलाइन',
  'chat.typing': 'लिख रहा है…',
  'chat.today': 'आज',
  'chat.log': 'बातचीत',

  'ui.switchLang': 'English',
  'ui.switchLangLabel': 'भाषा बदलें: English',
  'ui.placeholder': 'संदेश लिखें',
  'ui.send': 'भेजें',
  'ui.yes': 'हाँ',
  'ui.wait': 'रुकिए',
  'ui.sendPhoto': '{crop} की फ़ोटो भेजें',
  'ui.reset': 'नए सिरे से शुरू करें',
  'ui.photoChoices': 'फ़ोटो चुनिए',
  'ui.quickReplies': 'जवाब चुनिए',

  'tick.sent': 'भेजा गया',
  'tick.delivered': 'पहुँच गया',
  'tick.read': 'पढ़ लिया',

  'crop.onion': 'प्याज़',
  'crop.tomato': 'टमाटर',
  'crop.potato': 'आलू',
  'crop.alt.onion': 'प्याज़ की नमूना फ़ोटो',
  'crop.alt.tomato': 'टमाटर की नमूना फ़ोटो',
  'crop.alt.potato': 'आलू की नमूना फ़ोटो',

  'bot.greeting': 'नमस्ते! मैं मोलतोल हूँ। मैं आपके माल के लिए खरीदार बुलाता हूँ।',
  'bot.askPhoto': 'अपने माल की एक फ़ोटो भेजिए।',
  'bot.askPhotoFirst': 'पहले फ़ोटो भेजिए। नीचे से चुनिए।',
  'bot.gotPhoto': 'फ़ोटो मिल गई।',
  'bot.askQuantity': 'कितना माल है? क्विंटल में लिखिए। जैसे: 20',
  'bot.badQuantity': 'मात्रा समझ नहीं आई। सिर्फ़ संख्या लिखिए। जैसे: 20 क्विंटल।',
  'bot.tooLittle': 'यह बहुत कम है। कम से कम 1 क्विंटल लिखिए।',
  'bot.tooMuch': 'यह बहुत ज़्यादा है। 500 क्विंटल तक लिखिए।',
  'bot.confirm':
    '{crop}, {qty} क्विंटल।\nअनुमानित ग्रेड: {grade} (सिर्फ़ अंदाज़ा)।\nआपकी न्यूनतम कीमत: ₹{reserve} प्रति क्विंटल (demo data)।\nभेज दूँ?',
  'bot.confirmHint': 'नीचे से “हाँ” या “रुकिए” चुनिए।',
  'bot.wait': 'ठीक है। नई मात्रा लिखिए।',
  'bot.posted': 'माल दर्ज हो गया।\nअगले {minutes} मिनट में खरीदार बोली लगाएँगे।',
  'bot.postedNext': 'सबसे ऊँची बोली मैं यहीं बताऊँगा।',
  'bot.alreadyPosted': 'आपका माल दर्ज है। बोली आने पर मैं बताऊँगा।',
  'bot.error': 'कुछ गड़बड़ हुई। फिर से कोशिश कीजिए।',
  'bot.sold': 'पक्का! ₹{amount} प्रति क्विंटल पर बिका।\nहब: {hub}।\nहब पर तौल के बाद भुगतान जारी होगा।',
  'bot.reserveNotMet': 'अभी की बोली आपकी न्यूनतम कीमत से कम है। थोड़ा रुकिए।',
  'bot.noBidsYet': 'अभी कोई बोली नहीं आई।',
  'bot.keepWaiting': 'ठीक है। नई बोली आए तो मैं बताऊँगा।',
  'bot.expired': 'समय पूरा हुआ। इस बार माल नहीं बिका।',
  'bot.noBidsClosed': 'समय पूरा हुआ। कोई बोली नहीं आई।',
  'bot.closedAlready': 'यह माल बंद हो चुका है।',

  'bid.title': 'सबसे ऊँची बोली',
  'bid.none': 'अभी कोई बोली नहीं। खरीदार देख रहे हैं।',
  'bid.perQuintal': 'प्रति क्विंटल',
  'bid.belowReserve': 'यह आपकी न्यूनतम कीमत से कम है।',
  'bid.verified': 'सत्यापित खरीदार',
  'bid.deposit': 'जमा राशि सुरक्षित',
  'bid.closed': 'बंद',
  'bid.sold': 'बिक गया',
  'bid.sr': 'सबसे ऊँची बोली ₹{amount} प्रति क्विंटल',
} as const

export type MessageKey = keyof typeof hi

const en: Record<MessageKey, string> = {
  'chat.name': 'Moltol',
  'chat.online': 'online',
  'chat.typing': 'typing…',
  'chat.today': 'Today',
  'chat.log': 'Conversation',

  'ui.switchLang': 'हिंदी',
  'ui.switchLangLabel': 'Change language: हिंदी',
  'ui.placeholder': 'Type a message',
  'ui.send': 'Send',
  'ui.yes': 'Yes',
  'ui.wait': 'Wait',
  'ui.sendPhoto': 'Send {crop} photo',
  'ui.reset': 'Start over',
  'ui.photoChoices': 'Choose a photo',
  'ui.quickReplies': 'Choose a reply',

  'tick.sent': 'Sent',
  'tick.delivered': 'Delivered',
  'tick.read': 'Read',

  'crop.onion': 'Onion',
  'crop.tomato': 'Tomato',
  'crop.potato': 'Potato',
  'crop.alt.onion': 'Sample photo of onions',
  'crop.alt.tomato': 'Sample photo of tomatoes',
  'crop.alt.potato': 'Sample photo of potatoes',

  'bot.greeting': "Hello! I'm Moltol. I bring buyers to your produce.",
  'bot.askPhoto': 'Send one photo of your produce.',
  'bot.askPhotoFirst': 'Send a photo first. Choose one below.',
  'bot.gotPhoto': 'Got the photo.',
  'bot.askQuantity': 'How much do you have? Write it in quintal. Like: 20',
  'bot.badQuantity': "I didn't get the amount. Write just a number. Like: 20 quintal.",
  'bot.tooLittle': 'That is too small. Write at least 1 quintal.',
  'bot.tooMuch': 'That is too much. Write up to 500 quintal.',
  'bot.confirm':
    '{crop}, {qty} quintal.\nIndicative grade: {grade} (a guess only).\nYour minimum price: ₹{reserve} per quintal (demo data).\nShall I post it?',
  'bot.confirmHint': 'Choose “Yes” or “Wait” below.',
  'bot.wait': 'OK. Write the new amount.',
  'bot.posted': 'Your lot is posted.\nBuyers will bid for the next {minutes} minutes.',
  'bot.postedNext': 'I will send the top bid here.',
  'bot.alreadyPosted': 'Your lot is posted. I will tell you when bids come in.',
  'bot.error': 'Something went wrong. Please try again.',
  'bot.sold':
    'Done! Sold at ₹{amount} per quintal.\nHub: {hub}.\nPayment is released at the hub after weigh-in.',
  'bot.reserveNotMet': 'The current bid is below your minimum price. Please wait a little.',
  'bot.noBidsYet': 'No bids yet.',
  'bot.keepWaiting': 'OK. I will tell you if a new bid comes.',
  'bot.expired': 'Time is up. The lot did not sell this time.',
  'bot.noBidsClosed': 'Time is up. No bids came in.',
  'bot.closedAlready': 'This lot is already closed.',

  'bid.title': 'Top bid',
  'bid.none': 'No bids yet. Buyers are looking.',
  'bid.perQuintal': 'per quintal',
  'bid.belowReserve': 'This is below your minimum price.',
  'bid.verified': 'Verified buyer',
  'bid.deposit': 'Deposit held',
  'bid.closed': 'Closed',
  'bid.sold': 'Sold',
  'bid.sr': 'Top bid ₹{amount} per quintal',
}

export const strings: Record<Lang, Record<MessageKey, string>> = { hi, en }

export type Vars = Record<string, string | number>

export function t(lang: Lang, key: MessageKey, vars: Vars = {}): string {
  return strings[lang][key].replace(/\{(\w+)\}/g, (_, name: string) =>
    name in vars ? String(vars[name]) : `{${name}}`,
  )
}
