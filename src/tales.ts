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
      'Rows of serious potatoes sit up in the soil, turning all their eyes towards the kitchen.',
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
      'A passing sardine inspects the hook, nods politely, and swims through a thick cloud.',
    ],
  },
  chandalee: {
    title: 'Queue For The Crown',
    lines: [
      'Silver mirror balls dip in a slow, glittering bow along both sides of the carpet.',
      'Behind a velvet rope, seven brass crowns shuffle forward for their turn to be worn.',
      'A plastic party hat tries to jump the queue and gets escorted out by a spotlight.',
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
  "Dear stranger, if you find a mustard cardigan on your shore, it's mine. Please don't tumble dry it. Warmest, Nan.",
  'From Cape Glass Lighthouse: our foghorn now plays a polite B-flat. If the gulls stop arguing with it, do write back.',
  'Logbook, Tuesday: I have circled what I believed was Port Alder three times. It appears to be a very round barge.',
  'STOP DROPPING GLASS IN MY DRIVEWAY. I HAVE SIXTEEN PEBBLES TO SORT BEFORE HIGH TIDE. SIGNED, THE LARGE RED ONE.',
  "Greetings from Pebble Spit. Should a green park bench wash ashore, it's ours and the brass plaque is slightly wonky.",
  'To whoever opens this: my sourdough starter escaped the jar on Thursday. If you see a pale loaf swimming west, let it go.',
  'Station Four rainfall report: seven millimetres, plus one frog who climbed into the funnel and refused to be measured.',
  'I dropped a parcel for Mist Harbour off the stern. It contained six grey woollen socks and a tin of shortbread. Enjoy.',
  'Forty years of joinery taught me two things: measure twice, and never build a shed on a sloping beach at dusk.',
  'Science test number four. If this reaches another island, my brother owes me his good rubber and half a jam sandwich.',
  'Field note: the sea thrift on North Skerry grows strictly sideways. Either the wind is relentless or the plants are stubborn.',
  "Our harbour clock runs twelve minutes fast whenever the wind turns south. Nobody fixes it because we're finally punctual.",
  "I lost my binoculars off the jetty. I'm fairly sure I spotted a rare seabird, though it may have been a floating bucket.",
  'My ninth batch of mugs came out leaning to the left. Ideal for drinking tea on a rocking boat; enquire at Clay Point.',
  'Overdue notice: Guide to Local Knots was due back in April. Keep it if you like, as our mooring rope came undone anyway.',
  'The black ewe learnt to unlatch the lower gate again. She is harmless, fond of pears, and answers to Councillor.',
  "Correction to the 1998 chart: Inkblot Reef doesn't exist. I sneezed while finishing the cove and was too shy to redraw it.",
  'I found one size-nine rubber boot while diving at twelve metres. If you own the right one, we have half a sensible outfit.',
  'I practised cello scales on the breakwater all morning. Three seals surfaced, listened politely, and left before the arpeggios.',
  "I finished repairing the east jetty with one stone block left over. I've named it Gerald and given it a view of the bay.",
  "Stranded on Tern Sandbar until four o'clock. Not an emergency, just wishing I had packed biscuits alongside the kettle.",
  'Month six at the coastal observatory. I saw a magnificent grey cloud through the telescope tonight, very crisp around the edges.',
  'Three leeks, brown twine, mint tea, bicycle oil, and remember not to put the shopping list in the empty cordial bottle.',
  'Notice from the 07:15 ferry: we departed at 07:19 because a duck was crossing the gangplank and refused to be hurried.',
  'I wrote this while waiting for the kettle to boil. Wherever this bottle lands, I hope you have a warm mug and a quiet afternoon.',
  'Please be on the lookout for a large gull wearing a paper napkin. It stole my cheese scone straight off the garden table and has no shame.',
  "Today I finally planted the rosemary bush my neighbour gave me last spring. If you're putting off something small and good, this is your sign.",
  "Hello from Otter Bay. If a yellow rubber duck washes up on your beach, please tell it that bath time is over and we're not cross.",
  "It's raining hard on my window tonight, so I'm sending a dry hello out to sea. Tell your neighbours they're doing a fine job.",
  "I tried to knit a scarf during the winter storm and somehow ended up with a very narrow blanket. If you're cold and long, write back.",
  'We packed up our little cottage by the bay today. I left the porch light on one last time, just in case the sea wanted to say goodbye.',
  "My cat stepped on my wet watercolour painting of the coast. There's now a paw-shaped island west of here, and I'm keeping it on the map.",
];

export const HEADLINES = [
  '{a} has made a formal complaint to the tide for arriving four minutes early on the beach.',
  "Local meteorologists confirm today's cloud is the same cloud as Tuesday, just facing left.",
  '{a} and {b} have ended their week-long staring contest after both forgot who blinked on Thursday.',
  '{a} has covered a cafe table in the plaza with seventeen maps of the same puddle.',
  'The shop reports {item} was handed in at dawn; whoever left it included a very polite apology note.',
  '{a} insists {item} by the fountain is an art display and has asked passers-by not to sneeze near it.',
  'A meeting at the cafe tables ended early when {a} and {b} began debating whether benches count as furniture.',
  'A seagull by the beach has learnt to queue behind {a}, and nobody is quite sure what to do.',
  '{a} was spotted measuring the bridge with a teaspoon and refused to share the results.',
  'Neighbours confirm {item} from {a} to {b} arrived safely after visiting three wrong doorsteps.',
  'The bridge remains open, though {a} has chalked a slow lane on the left for anyone carrying soup.',
  "Neighbours are reminded that the echo in the north wood doesn't get a vote on lunch plans.",
  '{a} and {b} opened rival umbrella repair stalls directly opposite each other during a dry spell.',
  'An unscheduled parade led by {a} and {b} lasted twelve paces before both stopped to admire a moth.',
  '{a} claims to have traded {item} for a shiny brass button and describes the deal as historic.',
  'Shop staff confirm {item} was weighed three times this morning just to be certain it was real.',
  '{a} and {b} have formed a tiny club to decide which tree by the river casts the politest shade.',
  "A mild breeze carried {a}'s hat two metres east; {b} retrieved it before the kettle even boiled.",
  'Someone found {item} balanced on the workbench; {a} denies all involvement but looks very pleased.',
  '{a} tried to show {b} a shortcut through the north wood and both came straight back to the meadow.',
  'The jukebox played the same tune twice in a row; {a} called it generous and refused to touch it.',
  'Mystery surrounds {item} left neatly on a tree stump, accompanied by a tiny folded paper boat.',
  '{a} and {b} tied for first place in an unofficial race to see who could fold a picnic rug slowest.',
  'Regulars at the plaza report the fountain is splashing with unusual enthusiasm and should be applauded.',
  '{a} brought {item} to show-and-tell at the plaza, only to remember nobody had scheduled one.',
  'A brief standstill formed behind a napping crab on the lane until {a} gently waved everyone past.',
  '{a} and {b} spent the morning swapping identical pebbles to see if either could tell the difference.',
  "Weather update: light drizzle expected later, though {a} maintains it's merely low-flying mist.",
  'Neighbours spotted {a} showing {item} to every fruit tree between the shop and the beach.',
  "{a} offered {b} {item} as peace terms after an intense dispute over how to pronounce 'archipelago'.",
  "After a quick vote in the meadow, everyone has agreed that this week's grass is 'adequately green'.",
  '{a} and {b} rehearsed a duet for two watering cans near the flowerbeds to mixed reviews from snails.',
  '{a} discovered {item} under a fern and immediately declared the surrounding square metre a museum.',
  'Footpath maintenance notes that {a} and {b} chalked a tiny zebra crossing for passing ladybirds.',
  'Someone has arranged the pinecones by height; {a} was seen nearby looking suspiciously pleased.',
  '{a} and {b} held a quiet meeting by the fountain to decide if {item} belongs in a basket or a pocket.',
  '{a} spent twenty minutes trying to skip a flat stone across the pond and claims two bounces count as three.',
  '{a} and {b} set up a tea tasting at the cafe tables using three identical mugs of warm water.',
  '{a} and {b} stood by the jukebox for ten minutes taking turns to tap their feet at different speeds.',
  '{a} left {item} on the workbench with a note asking if anyone knows how to make it slightly taller.',
  'Early risers saw {a} and {b} testing every bench in the plaza to rank them by morning sunshine.',
  '{a} has started greeting the fruit trees by name each morning and insists they look happier for it.',
  'Smoke drifted from the beach campfire after {a} tried to toast {item} on a very long stick.',
  '{a} and {b} spent the afternoon crossing both bridges to decide which one gives the better river view.',
  'The shop briefly ran out of paper bags after {a} asked to have {item} wrapped as a surprise for {b}.',
  '{a} was spotted sitting in the meadow with a notebook, counting how many bees visit the same daisy.',
  'Neighbours heard {a} humming into the plaza fountain to test whether the water makes the echo warmer.',
  '{a} returned from the north wood with pockets full of shiny acorns and refused to reveal the best tree.',
  "Someone left {item} neatly on {a}'s doorstep with a pebble on top so the breeze wouldn't take it.",
  '{a} asked {b} to save a sunny patch of sand on the beach, then got distracted by a crab for an hour.',
];

export const GAMES: Record<'copy' | 'seek', Record<Personality, { start: string; win: string; lose: string }>> = {
  copy: {
    leader: {
      start: 'Right, stretch your shoulders first. Watch my poses and copy them back when ready.',
      win: 'Spot on, every single pose. You kept the whole routine together nicely.',
      lose: 'You almost had the order there. Take a breather and we can try again whenever you like.',
    },
    calm: {
      start: 'No rush with the steps. Watch the shapes I make, then mirror them at your own pace.',
      win: 'Lovely rhythm. You matched each pose like it was second nature.',
      lose: 'That middle turn slips past everyone. You still looked very graceful doing it.',
    },
    cheeky: {
      start: 'Do you think you can keep up with my best moves? Watch closely, here we go.',
      win: 'Wait, you actually got the tricky elbow bit. I need a harder routine.',
      lose: "That tricky spin caught you out, did it? Don't worry, I tripped over it twice myself.",
    },
    quiet: {
      start: "Watch me, then copy each pose when you're ready. Nice and simple.",
      win: 'You got every single one right. That was really tidy.',
      lose: 'You were only one pose off. Do you want to try it once more?',
    },
    lively: {
      start: 'Dance floor is open! Watch my big moves and bounce them right back at me.',
      win: 'Oh, you nailed the whole set. We should take this routine straight to the plaza.',
      lose: 'You improvised a brand new step at the end, and honestly I respect the flair.',
    },
    dreamy: {
      start: "Let's be like ripples on the pond. Watch my poses and copy them as they drift past.",
      win: 'You remembered the exact order of the wobble. Even my own elbows forgot that part.',
      lose: 'Your version belonged to a slightly different Tuesday, which is still nice.',
    },
  },
  seek: {
    leader: {
      start: 'Three of us are heading for the trees. Give us a moment, then come round us up.',
      win: 'All three accounted for. Nobody can stay hidden on this island with you looking.',
      lose: 'Time ran out, though you walked right past my tree twice. Good effort out there.',
    },
    calm: {
      start: "Three of us will hide among the trees. Come and find us whenever you're ready.",
      win: 'You found every last one of us. That was a lovely excuse to sit under the leaves.',
      lose: 'The trees kept us hidden this time, though it looked like you had a nice walk.',
    },
    cheeky: {
      start: 'Three of us are slipping into the north wood. I hope you brought your detective hat.',
      win: 'How did you spot all three so fast? Somebody must have stepped on a twig.',
      lose: 'The bushes won today. You nearly caught me peeking out from behind my tree, though.',
    },
    quiet: {
      start: 'Three of us are going to hide behind the trees. Come and find us when you like.',
      win: "You found all three of us. I don't think anywhere on the island is safe.",
      lose: 'We stayed hidden this time. You walked right past me once, though.',
    },
    lively: {
      start: 'Three of us are diving into the trees. Count to ten and come track us all down.',
      win: 'You found all three of us! I barely had time to stop giggling before you spotted me.',
      lose: 'Time ran out just in time for us. You were only a few steps away, so you nearly had us.',
    },
    dreamy: {
      start: 'Three of us are going to pretend to be particularly quiet bushes. Come find us.',
      win: "You saw right through our leafy disguises. How did you know I wasn't a bush?",
      lose: 'The shade swallowed us up this time. Thank you for visiting all the nice trees.',
    },
  },
};

export const BIRTHDAY: Record<Personality, { theirs: string[]; yours: string[] }> = {
  leader: {
    theirs: [
      "It's my birthday today, though please don't make a fuss. I'm just glad you popped over.",
      'Another year older, and I still check that everyone got a slice before I take mine.',
    ],
    yours: [
      "Happy birthday. Take the whole day off chores, I'll keep an eye on the plaza.",
      'Wishing you a steady, splendid birthday. Make sure you actually stop to enjoy it.',
    ],
  },
  calm: {
    theirs: [
      'My birthday sneaked in quietly this morning. A pot of tea and good company is plenty.',
      "It's a gentle sort of milestone today. Lovely of you to wander by and say hello.",
    ],
    yours: [
      'Happy birthday to you. May today unfold slowly, with warm light on every bench.',
      'Wishing you the kindest birthday. You bring a very peaceful sort of cheer here.',
    ],
  },
  cheeky: {
    theirs: [
      "It's officially my birthday, which means I get first dibs on the sunniest bench.",
      "Don't tell the others, but I'm accepting compliments at double value today.",
    ],
    yours: [
      'Happy birthday. I promise not to play a single prank on you until midnight.',
      'Look who gets to be island royalty for twenty-four hours. Enjoy the crown.',
    ],
  },
  quiet: {
    theirs: [
      "It's my birthday today, so I made a small cake. Would you like the corner piece?",
      "I'm a year older today, though I still prefer a quiet afternoon. I'm glad you stopped by.",
    ],
    yours: [
      'Happy birthday. I hope today turns out to be a really good one for you.',
      "It's your day today. Pick a nice spot by the river and stay for a while.",
    ],
  },
  lively: {
    theirs: [
      'Happy birthday to me! I put on my best socks and practised my grin all morning.',
      "It's my big day and the confetti is already escaping out of my pockets.",
    ],
    yours: [
      'Happy birthday! The whole cove ought to be waving streamers for you today.',
      "It's your birthday, so I'm officially cheering twice as loud whenever you walk past.",
    ],
  },
  dreamy: {
    theirs: [
      'Apparently I was born on this exact date, which feels like a tidy coincidence.',
      "It's my birthday today, so I told the clouds to look extra puffy for the occasion.",
    ],
    yours: [
      'Happy birthday. I wished you good weather, and also that your shoes never squeak.',
      'I hope your birthday is full of little treasures and gentle, friendly breezes.',
    ],
  },
};

export const HAPPENINGS = {
  party: {
    title: 'Friday Plaza Dance',
    line: "There's dancing in the plaza all day, and everyone turns up from 6 in the evening.",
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
    line: "It's {name}'s birthday today, so drop by and pass on your best wishes.",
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
    'You caught me. To be fair, this tree trunk turned out to be much thinner than I thought.',
    'Oh, well spotted. I was convinced nobody ever checks behind the hydrangeas.',
    'Drat, right as I was getting comfortable in the clover.',
    'You saw my shadow sticking out the side, I just know it.',
    "Well found! Next round I'm wearing green socks so I blend in with the grass.",
  ],
};
