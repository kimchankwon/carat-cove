import type { Personality } from './characters.ts';

export const DREAMS: Record<string, { title: string; lines: string[] }> = {
  choitcherry: {
    title: 'The Endless Headcount',
    lines: [
      'A careful roll call reaches fourteen neighbours, then quietly doubles to twenty-eight.',
      'Dozens of tiny copies march past in tidy rows, all raising a paw on cue.',
      'Halfway through the third column, the copies pull out clipboards and count you back.',
    ],
  },
  jjongtoram: {
    title: 'High Stakes Peach',
    lines: [
      'The tide deals five soggy cards onto a driftwood table and loses badly.',
      'For winnings, the sea coughs up a peach the size of a shed, then rains down dozens more.',
      'Nobody mentions the ace tucked behind a floppy ear, and the sea demands a rematch.',
    ],
  },
  shuasumi: {
    title: 'Island Sized Soak',
    lines: [
      'The whole island has become one steaming cedar tub, calm as a Sunday afternoon.',
      'Acoustic guitars drift past in a lazy circle, humming a single warm chord.',
      'You reach for a towel and pull up a brass plug that nobody dares to touch.',
    ],
  },
  ocl: {
    title: 'One Cube Taller',
    lines: [
      'A neat stack of puzzle cubes sits in the meadow, every square politely scrambled.',
      'Each time you glance away for a second, the tower gains another storey without a sound.',
      'At the very top, three stacked cats are solving the same side three different ways.',
    ],
  },
  tamtam: {
    title: 'Floor Of Bass',
    lines: [
      'Every paving stone in the plaza is a speaker, vibrating gently under your shoes.',
      'A line of glossy beetles nails an eight-count turn with startling footwork.',
      'One woodlouse misses the beat, curls into a ball, and calls it a solo.',
    ],
  },
  foxdungee: {
    title: 'Overdue Furniture',
    lines: [
      'Tall oak bookshelves clomp down the lane in single file, spines facing forward.',
      'They pause at the library steps to wipe their feet and check their own due dates.',
      'A pocket dictionary at the back shushes a passing gull for breathing too loudly.',
    ],
  },
  ppyopuli: {
    title: 'Eight Bowls A Bar',
    lines: [
      'Steaming bowls of white rice drop from the clouds in strict, unhurried time.',
      'Eight per bar, landing softly on the grass without spilling a single grain.',
      'On the ninth beat a pair of chopsticks taps the rim and everyone starts over.',
    ],
  },
  doa: {
    title: 'Wrong Way Sunflowers',
    lines: [
      'A full note rings out across the hillside, clear enough to rattle the fence posts.',
      'Every sunflower in the field pivots away from the afternoon sun to face the singer.',
      'The sun lingers awkwardly behind a cloud, waiting its turn for an encore.',
    ],
  },
  kimja: {
    title: 'Council Of Spuds',
    lines: [
      'Rows of earnest potatoes sit upright in the soil, craning their eyes towards the kitchen.',
      'They raise small sprouts to ask about seasoning, posture, and sensible bedtimes.',
      'A mashed one at the back takes notes anyway, purely out of respect.',
    ],
  },
  thepalee: {
    title: 'Oolong Crossing',
    lines: [
      'Porcelain teapots line the ridge, pouring a slow amber river down to the bay.',
      'A green dragonfly rows a walnut shell across the steam with tidy, even strokes.',
      'Halfway over, it stops to let the current steep for thirty more seconds.',
    ],
  },
  bboogyuli: {
    title: 'The Citrus Bulletin',
    lines: [
      'A semicircle of plump tangerines sits on the jetty, passing a tiny microphone.',
      'Each one delivers the island news in turn, pausing dramatically before the punchline.',
      'The smallest tangerine has no actual scoop, so it reports on the weather twice.',
    ],
  },
  nonver: {
    title: 'High Altitude Shoal',
    lines: [
      'Silver mackerel drift past the clouds in unhurried schools, flicking their tails.',
      'You cast a line straight upwards, and nobody on the grass seems to mind.',
      'A passing sardine inspects the hook, nods politely, and swims through a cumulus.',
    ],
  },
  chandalee: {
    title: 'Queue For The Crown',
    lines: [
      'Silver mirror balls dip in a slow, glittering bow along both sides of the carpet.',
      'Behind a velvet rope, seven brass crowns shuffle forward for their turn to be worn.',
      'A plastic party hat tries to cut in line and gets escorted out by a spotlight.',
    ],
  },
  bongbongee: {
    title: 'The Snail Derby',
    lines: [
      'Four garden snails lean over the chalk start line with fierce concentration.',
      'A packed stadium of glowing light sticks waves in unison as pom poms rustle.',
      'Three hours later, the crowd erupts because first place has cleared a pebble.',
    ],
  },
};

export const LETTERS = [
  'Dear stranger, if you find a mustard cardigan on your shore, it is mine. Please do not tumble dry it. Warmest, Nan.',
  'From Cape Glass Lighthouse: our foghorn now plays a polite B-flat. If the gulls stop arguing with it, do write back.',
  'Logbook, Tuesday: I have circled what I believed was Port Alder three times. It appears to be a very round barge.',
  'STOP DROPPING GLASS IN MY DRIVEWAY. I HAVE SIXTEEN PEBBLES TO SORT BEFORE HIGH TIDE. SIGNED, THE LARGE RED ONE.',
  'Greetings from Pebble Spit. Should a green park bench wash ashore, it is ours and the brass plaque is slightly wonky.',
  'To whoever opens this: my sourdough starter escaped the jar on Thursday. If you see a pale loaf swimming west, let it go.',
  'Station Four rainfall report: seven millimetres, plus one frog who climbed into the funnel and refused to be measured.',
  'I dropped a parcel for Mist Harbour off the stern. It contained six grey woollen socks and a tin of shortbread. Enjoy.',
  'Forty years of joinery taught me two things: measure twice, and never build a shed on a sloping beach at dusk.',
  'Science test number four. If this reaches another island, my brother owes me his good rubber and half a jam sandwich.',
  'Field note: the sea thrift on North Skerry grows strictly sideways. Either the wind is relentless or the plants are stubborn.',
  'Our harbour clock runs twelve minutes fast whenever the wind turns south. Nobody fixes it because we are finally punctual.',
  'Lost my binoculars off the jetty. I am now fairly sure I spotted a rare petrel, though it may have been a floating bucket.',
  'Kiln batch nine came out leaning slightly to the left. Ideal for drinking tea on a listing boat; enquire at Clay Point.',
  'Overdue notice: Guide to Local Knots was due back in April. Keep it if you like, as our mooring rope came undone anyway.',
  'The black ewe learnt to unlatch the lower gate again. She is harmless, fond of pears, and answers to Councillor.',
  'Correction to the 1998 chart: Inkblot Reef does not exist. I sneezed while finishing the cove and was too shy to redraw it.',
  'Found one size-nine rubber boot at twelve metres. If you own the matching right one, we have half a sensible outfit.',
  'I practised cello scales on the breakwater all morning. Three seals surfaced, listened politely, and left before the arpeggios.',
  'Finished repairing the east jetty with one granite block left over. I have named it Gerald and given it a view of the bay.',
  "Stranded on Tern Sandbar until four o'clock. Not an emergency, just wishing I had packed biscuits alongside the kettle.",
  'Month six at the coastal observatory. Saw a magnificent grey cloud through the telescope tonight, very crisp around the edges.',
  'Three leeks, brown twine, mint tea, bicycle oil, and remember not to put the shopping list in the empty cordial bottle.',
  'Notice from the 07:15 ferry: we departed at 07:19 because a duck was crossing the gangplank and refused to be hurried.',
];

export const HEADLINES = [
  '{a} has filed a formal complaint with the tide for arriving four minutes early at the pier.',
  "Local meteorologists confirm today's cloud is the same cloud as Tuesday, just facing left.",
  '{a} and {b} have ended their week-long staring contest after both forgot who blinked on Thursday.',
  'The plaza noticeboard is temporarily full after {a} pinned up seventeen maps of the same puddle.',
  'Lost and found reports {item} turned in at dawn; whoever owns it left a very polite apology note.',
  '{a} insists {item} on the jetty is an art installation and has asked passers-by not to sneeze near it.',
  'Council meeting adjourned early when {a} and {b} agreed to debate whether benches count as furniture.',
  'A seagull near the harbour has learned to queue behind {a}, raising concerns about avian etiquette.',
  '{a} was spotted measuring the orchard fence with a teaspoon and declined to comment on the findings.',
  'Island postal service confirms {item} addressed to {b} from {a} arrived via three wrong postboxes.',
  'The bridge remains open, though {a} has chalked a slow lane on the left for anyone carrying soup.',
  'Residents are reminded that the echo by the cliff is not an official village committee member.',
  '{a} and {b} opened rival umbrella repair stalls directly opposite each other during a dry spell.',
  'An unscheduled parade led by {a} and {b} lasted twelve paces before both stopped to admire a moth.',
  '{a} claims to have traded {item} for a shiny brass button and describes the deal as historic.',
  'Shop staff confirm {item} was weighed three times this morning just to be certain it was real.',
  '{a} and {b} have formed a tiny club to decide which willow casts the politest afternoon shade.',
  "A mild breeze carried {a}'s hat two metres east; {b} retrieved it before the kettle even boiled.",
  'Gardeners found {item} balanced atop the garden gate; {a} denies all involvement but looks smug.',
  '{a} attempted to teach {b} a shortcut through the pines and both emerged back at the same signpost.',
  'The village clock chimed thirteen at noon; {a} called it generous and refused to reset the hands.',
  'Mystery surrounds {item} left neatly on a tree stump, accompanied by a tiny folded paper boat.',
  '{a} and {b} tied for first place in an unofficial race to see who could fold a picnic rug slowest.',
  'Harbour watch advises that the buoy is bobbing with unusual enthusiasm and should be applauded.',
  '{a} brought {item} to show-and-tell at the plaza, only to remember nobody had scheduled one.',
  'A brief standstill formed behind a napping crab on the lane until {a} gently waved everyone past.',
  '{a} and {b} spent the morning swapping identical pebbles to see if either could tell the difference.',
  'Weather update: light drizzle expected later, though {a} maintains it is merely low-flying mist.',
  'Residents spotted {a} showing {item} to every lamppost between the shop and the eastern beach.',
  "{a} offered {b} {item} as peace terms after an intense dispute over how to pronounce 'archipelago'.",
  "The orchard committee has declared this season's grass 'adequately green' following a brief vote.",
  '{a} and {b} rehearsed a duet for two watering cans near the flowerbeds to mixed reviews from snails.',
  '{a} discovered {item} under a fern and immediately declared the surrounding square metre a museum.',
  'Footpath maintenance notes that {a} and {b} chalked a tiny zebra crossing for passing ladybirds.',
  'Someone has arranged the pinecones by height; {a} was seen nearby looking suspiciously pleased.',
  '{a} and {b} held a quiet summit by the well to decide if {item} belongs in a basket or a pocket.',
];

export const GAMES: Record<'copy' | 'seek', Record<Personality, { start: string; win: string; lose: string }>> = {
  copy: {
    leader: {
      start: 'Right, stretch your shoulders first. Watch my poses and copy them back when ready.',
      win: 'Spot on, every single pose. You kept the whole routine together nicely.',
      lose: 'Almost had the order there. Take a breather and we can run it again anytime.',
    },
    calm: {
      start: 'No rush with the steps. Watch the shapes I make, then mirror them at your own pace.',
      win: 'Lovely rhythm. You matched each pose like it was second nature.',
      lose: 'That middle turn slips past everyone. You still looked very graceful doing it.',
    },
    cheeky: {
      start: 'Bet you cannot keep up with my signature sequence. Eyes front, here we go.',
      win: 'Wait, you actually got the tricky elbow bit. I need a harder routine.',
      lose: 'Got you with the fake-out spin. Do not worry, I tripped over that one twice myself.',
    },
    quiet: {
      start: 'Watch closely. Copy the poses. Simple.',
      win: 'Exact match. Very tidy.',
      lose: 'One pose off. Still decent form.',
    },
    lively: {
      start: 'Dance floor is open! Watch my big moves and bounce them right back at me.',
      win: 'Oh, you nailed the whole set. We should take this routine straight to the plaza.',
      lose: 'You improvised a brand new step at the end, and honestly I respect the flair.',
    },
    dreamy: {
      start: 'Pretend you are a puddle reflecting a heron. Copy my poses when they drift past.',
      win: 'You remembered the exact order of the wobble. Even my own elbows forgot that part.',
      lose: 'Your version belonged to a slightly different Tuesday, which is still nice.',
    },
  },
  seek: {
    leader: {
      start: 'Three of us are heading for the trees. Give us a moment, then come round us up.',
      win: 'All three accounted for. Nobody can stay hidden on this island with you looking.',
      lose: 'Time ran out, though you were right past my oak twice. Good effort out there.',
    },
    calm: {
      start: 'Three of us will tuck ourselves among the trunks. Come find us when you are ready.',
      win: 'You found every last one of us. That was a lovely excuse to sit under the leaves.',
      lose: 'The woods kept us hidden this time, though you gave us a very brisk stroll.',
    },
    cheeky: {
      start: 'Three of us are vanishing into the orchard. Hope you brought your detective hat.',
      win: 'How did you spot all three so fast? Somebody must have stepped on a twig.',
      lose: 'Outfoxed by foliage today. Still, you nearly caught me peeking around the cedar.',
    },
    quiet: {
      start: 'Three of us. Behind the trees. Come find us.',
      win: 'Found all three. Nowhere is safe.',
      lose: 'We stayed hidden. You walked close, though.',
    },
    lively: {
      start: 'Three of us are diving into the trees. Count to ten and come track us all down.',
      win: 'You bagged all three of us! I barely even had time to finish stifling my laugh.',
      lose: 'The trees saved us at the bell. You were metres away, so you practically had us.',
    },
    dreamy: {
      start: 'Three of us are going to pretend to be particularly quiet bushes. Come find us.',
      win: 'You saw right through our botanical disguises. Every single one of us.',
      lose: 'The shade swallowed us up this time. Thank you for visiting all the nice trees.',
    },
  },
};

export const BIRTHDAY: Record<Personality, { theirs: string[]; yours: string[] }> = {
  leader: {
    theirs: [
      'It is my birthday today, though please do not fuss; just glad you popped over.',
      'Another year older, and I still check that everyone got a slice before I take mine.',
    ],
    yours: [
      'Happy birthday. Take the whole day off chores, I will keep an eye on the plaza.',
      'Wishing you a steady, splendid birthday. Make sure you actually stop to enjoy it.',
    ],
  },
  calm: {
    theirs: [
      'My birthday snuck in quietly this morning. A pot of tea and good company is plenty.',
      'It is a gentle sort of milestone today. Lovely of you to wander by and say hello.',
    ],
    yours: [
      'Happy birthday to you. May today unfold slowly, with warm light on every bench.',
      'Wishing you the kindest birthday. You bring a very peaceful sort of cheer here.',
    ],
  },
  cheeky: {
    theirs: [
      'It is officially my birthday, which means I get first dibs on the sunny hammock.',
      'Do not tell the others, but I am accepting compliments at double value today.',
    ],
    yours: [
      'Happy birthday. I promise not to play a single prank on you until midnight.',
      'Look who gets to be island royalty for twenty-four hours. Enjoy the crown.',
    ],
  },
  quiet: {
    theirs: [
      'My birthday. Made a small cake. You can have the corner piece.',
      'Older by one year. Still prefer a quiet afternoon. Glad you stopped by.',
    ],
    yours: [
      'Happy birthday. Hope today is an unusually good one.',
      'Your day today. Pick a nice spot by the water and stay awhile.',
    ],
  },
  lively: {
    theirs: [
      'Happy birthday to me! I put on my best socks and practised my grin all morning.',
      'It is my big day and the confetti is already escaping out of my pockets.',
    ],
    yours: [
      'Happy birthday! The whole cove ought to be waving streamers for you today.',
      'It is your birthday, so I am officially cheering twice as loud whenever you walk past.',
    ],
  },
  dreamy: {
    theirs: [
      'Apparently I was born on this exact date, which feels like a tidy coincidence.',
      'It is my birthday today, so I told the clouds to look extra puffy for the occasion.',
    ],
    yours: [
      'Happy birthday. I wished you good weather, and also that your shoes never squeak.',
      'May your birthday be full of odd little treasures and completely cooperative breezes.',
    ],
  },
};

export const HAPPENINGS = {
  party: {
    title: 'Friday Plaza Dance',
    line: 'There is dancing in the plaza all day, and everyone turns up from 6 in the evening.',
  },
  derby: {
    title: 'Saturday Fishing Derby',
    line: 'The Saturday fishing derby is on today, with prizes waiting at 3, 6 and 10 fish.',
  },
  bugs: {
    title: 'Sunday Bug Hunt',
    line: 'Today is the Sunday bug hunt, offering prizes when you catch 2, 4 and 7 bugs.',
  },
  shells: {
    title: 'Winter Shell Hunt',
    line: 'The Sunday winter shell hunt is underway, with prizes at 5, 10 and 16 shells.',
  },
  fireworks: {
    title: 'Evening Fireworks Display',
    line: 'Fireworks are launching over the cove tonight from 7, so find a clear patch of sky.',
  },
  birthday: {
    title: 'Island Birthday Today',
    line: "It is {name}'s birthday today, so drop by and pass on your best wishes.",
  },
};

export const HIDING = {
  rustle: [
    'hehe.',
    'rustle, rustle.',
    'whoops, twig.',
    'shh, steady.',
    'pfft.',
    'ahem, nothing here.',
  ],
  found: [
    'Busted. My ears gave me away over the hedge, did they?',
    'Ah, fair enough. I thought this fern was much wider than it turned out to be.',
    'You found me. Honestly, my ankles were starting to fall asleep anyway.',
    'Caught red-handed. Well, mostly caught behind a remarkably thin birch trunk.',
    'Oh, well spotted. I was convinced nobody ever checks behind the hydrangeas.',
    'Drat, right as I was getting comfortable in the clover.',
    'You saw my shadow sticking out the side, I just know it.',
    'Nicely tracked down. Next round I am wearing mossy socks for proper camouflage.',
  ],
};
