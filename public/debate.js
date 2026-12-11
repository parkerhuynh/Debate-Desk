'use strict';
/* Debate knowledge for the Prep page and map templates.
   Summaries of how positions work — a study guide, not card text. */

const TOPIC = {
  season: '2026-27',
  resolution: 'Resolved: The United States federal government should establish national health insurance in the United States.',
  shorthand: [
    ['M4A', 'Medicare for All'], ['NHI', 'national health insurance'], ['SP', 'single payer'], ['PO', 'public option'],
    ['UCC', 'universal catastrophic coverage'], ['NHS', 'government owns and runs care (Beveridge model)'], ['ESI', 'employer-sponsored insurance'],
    ['ACA', 'Affordable Care Act'], ['EHBs', 'the ACA’s 10 essential health benefits'], ['EPTCs', 'enhanced premium tax credits'],
    ['OBBBA', 'One Big Beautiful Bill Act'], ['IRA', 'Inflation Reduction Act'], ['MA', 'Medicare Advantage'], ['FMAP', 'federal Medicaid matching rate'],
    ['ERISA', 'Employee Retirement Income Security Act (preemption fights)'], ['FFS', 'fee-for-service'], ['VBC', 'value-based care'],
    ['GOB', 'global operating budgets'], ['BIR', 'billing and insurance-related costs'], ['PERI', 'UMass Amherst cost study'], ['CBO', 'Congressional Budget Office'],
  ],
  affs: [
    ['Single payer', 'Government is the one payer for all care. Advantages: inequality, coverage, costs, economy, admin savings, drug prices, trust, job lock.'],
    ['Public option', 'A government plan on the ACA exchanges. Advantages: coverage and costs, stabilizing the ACA, job lock.'],
    ['ACA fixes', 'Universalize the ACA: auto-enrollment, reinsurance, rate caps, bring back the EPTCs, raise the mandate penalty.'],
    ['Catastrophic coverage', 'Covers only very high costs. Advantage: medical bankruptcy. Built to dodge the best DAs.'],
    ['Vouchers / premium support', 'Fixed-value voucher for a private plan. Market and fiscal advantages; expect T-NHI.'],
    ['Population subsets', 'NHI for one group: undocumented immigrants, military, Native nations (IHS), territories, prisoners, the poor, the elderly.'],
    ['Care subsets', 'One kind of care for everyone: mental health, long-term care, reproductive, gender-affirming, telehealth, drugs.'],
    ['Courts / right to health', 'The Supreme Court recognizes a Fourteenth Amendment right to healthcare.'],
  ],
  neg: [
    ['DAs', 'Politics (after the midterms: veto fights, lame duck, 2028), Pharma/biotech innovation, Economy and market shock, IRS / HHS tradeoff, budget tradeoff, federalism, gradualism, movements, payment-model innovation, taxes and capital flight.'],
    ['CPs', 'Uniform 50-state CP, NHS / nationalization, public option, free markets, funding CPs, PICs (group or coverage type), cities, international, advantage CPs.'],
    ['Ks', 'Cap (NHS alt, movements alt, socialism alt), Libertarian anarchism, Fiat K, antiblackness, settler colonialism, disability / medicalization, biopolitics, security, degrowth.'],
    ['T', 'NHI excludes single payer / includes single payer, T-establish, T-universal, T-comprehensive (the 10 EHBs), T-mandatory, T-subsets, T-USFG vs K affs.'],
    ['Impact turns', 'Inequality good, democracy collapse good, growth bad, cap good.'],
  ],
  generics: [
    'Every NHI aff answers four questions — each is a neg test: who is covered, what is covered, how it is paid for, how providers are paid. Silence = vagueness and funding links.',
    'Case takeouts: circumvention, lobbying waters it down, corporate capture, moral hazard, doctor shortages, rationing and wait times, demand outrunning supply.',
    'Rationing links are mostly non-unique (the status quo already rations). Stronger links come from upending an industry that is about a fifth of the economy: markets, jobs, taxes, R&D.',
    'Cost studies differ on three assumptions — utilization, payment rates, admin savings (PERI, Urban, Mercatus, CBO).',
    'States CP: the best aff deficit is ERISA preemption; also federal key / monopsony, Medicare infrastructure, state budgets. State single payer keeps failing on financing (Vermont).',
    'Check every number against a current source before it goes in a card — topic facts go stale fast.',
  ],
};

const GUIDE = [
  { id: 'da', name: 'Disadvantage', parts: [
      ['Uniqueness', 'The bad thing isn’t happening now, so the plan is what changes things.'],
      ['Link', 'The plan specifically causes that change.'],
      ['Internal link', 'The steps from the link to the impact. Often the weakest part.'],
      ['Impact', 'What happens in the end. Weigh by magnitude, probability, timeframe.'],
    ],
    answer: ['Non-unique: it’s happening anyway', 'No link — press on brink and threshold', 'Link turn: the plan prevents it', 'Impact defense', 'Impact turn: it’s actually good', 'Impact calculus vs. the advantages'],
    tips: ['Never link turn AND impact turn the same DA — that’s a double turn.', 'Defense weakens your own turns; a straight turn has no defense next to it.', 'Small plan? The DA needs a tight brink.'] },
  { id: 'cp', name: 'Counterplan', parts: [
      ['CP text', 'What the neg does instead. Read in the 1NC.'],
      ['Solvency', 'The CP solves all or most of the aff.'],
      ['Net benefit', 'A harm the plan causes that the CP avoids — usually a DA.'],
      ['Competition', 'Mutually exclusive, or doing both still triggers the net benefit. Functional and textual.'],
    ],
    answer: ['Solvency deficit — then weigh it against the net benefit', 'Perm do both', 'Perm do the CP (vs. PICs and process CPs)', 'Timeframe perm', 'Offense: the CP links to the net benefit, or its own DA', 'Theory: condo, PICs bad, process bad, multi-actor fiat'],
    tips: ['The more different the CP, go for a deficit. The more similar, go for a perm.', 'Your first deficit is the 1AC.', 'Severance and intrinsic perms invite “voter” theory.'] },
  { id: 'k', name: 'Kritik', parts: [
      ['Link', 'What the aff did (1AC assumptions, language, method) that triggers the harm.'],
      ['Impact', 'Why that’s harmful — often systemic and ongoing.'],
      ['Alternative', 'What to do instead. Works like a CP.'],
      ['Framework', 'How the judge should evaluate the round. Many K debates are decided here.'],
    ],
    answer: ['Framework: the aff weighs the plan', 'Perm: plan + alt', 'Specific no links (generic no-links lose)', 'Link turn OR impact turn — never say an oppression is good', 'Alt doesn’t solve', 'Case outweighs', 'Offense against the alt'],
    tips: ['Debate the K through the aff.', 'Answer each link separately.', 'If they kick the alt, they defend the status quo — you can still perm.'] },
  { id: 't', name: 'Topicality', parts: [
      ['Interpretation', 'A definition of a word in the resolution.'],
      ['Violation', 'The plan doesn’t meet it.'],
      ['Standards', 'Limits, ground, predictability — why the definition is better.'],
      ['Voters', 'Fairness and education. Competing interps vs. reasonability.'],
    ],
    answer: ['We meet', 'Counter-interpretation', 'Prefer our definition (quals, field context, intent to define)', 'They overlimit', 'Ground: list the DAs/CPs that still link', 'Predictable: it’s in the topic lit', 'Reasonability'],
    tips: ['Read several standards — they reinforce each other.', 'Plan text in a vacuum is a supplement, not a main answer.'] },
  { id: 'case', name: 'Case', parts: [
      ['Solvency takeouts', 'Circumvention, lobbying, no funding, vagueness.'],
      ['Internal-link defense', 'The chain doesn’t hold.'],
      ['Impact defense', 'The impact is overstated.'],
      ['Case turns', 'The plan makes the problem worse.'],
    ],
    answer: ['Extend the 1AC evidence', 'Refute their answer (bad study, wrong numbers, bias)', 'Read more cards', 'Add offense'],
    tips: ['Mix kinds of arguments, not just impact defense.', 'Look for 1AC cards that assume something the plan doesn’t do — set it up in CX.', 'A case neg beats a generic against new affs.'] },
];

const SPEECHES = [
  ['1AC', 8, 'Aff case: advantages, plan, solvency.'], ['CX', 3, '2N asks: set up links and competition.'],
  ['1NC', 8, 'Off-case shells + case.'], ['CX', 3, '1A asks: attack the evidence.'],
  ['2AC', 8, 'Answer everything. Best answer first on each sheet.'], ['CX', 3, '1N asks: lock in 2NR options.'],
  ['2NC', 8, 'Block part 1: bury the aff on what you might go for.'], ['CX', 3, '2A asks: set up the 1AR.'],
  ['1NR', 5, 'Block part 2: a different position.'], ['1AR', 5, 'Cover the 13-minute block. Know what the 2AR wants.'],
  ['2NR', 5, 'Pick the winner. Write the ballot. Predict the 2AR.'], ['2AR', 5, 'Name the win condition, compare impacts, exploit the 2NR.'],
];
const STRATEGY = [
  ['Neg', ['Build from the 2NR backward.', 'Pick positions that don’t share weaknesses.', 'Block: extend 2–3 viable 2NRs, give both speeches offense.', 'DA in the block: open with impact calculus and turns case.', '2NR: CP + DA is safer than DA + case. Don’t extend a link that also links to your CP.', 'Write the ballot with “even if” statements.']],
  ['Aff', ['Never spend more time answering an argument than it took to read.', 'Put the best answer first on each sheet.', 'Pressure the block with add-ons, cross-applications and condo.', '1AR: pick the best arguments and make sure they work together.', '2AR: name the win condition and tell the story of why it’s true.']],
  ['Cross-ex', ['Lead with the argument; ask closed questions; move on after two tries.', 'Answer calmly and briefly — think first.', 'Evidence comparison: descriptive vs. conclusive, snapshot vs. trend, “doesn’t assume the plan”, bias, quals, post-dating.']],
  ['Kicking', ['Concede defense on a different level from their offense.', 'Vs. an impact turn: concede link defense or non-uniqueness.', 'Vs. a link turn: concede impact defense, never uniqueness.', 'A straight-turned position can’t be kicked.']],
];
const THEORY = {
  skeleton: [
    ['Interpretation', 'What the rule should be — stated narrowly.'],
    ['Violation / we meet', 'Why they break it, or why you don’t.'],
    ['Standards — “Prefer it:”', 'Numbered ALL-CAPS labels, each a claim, warrant and impact.'],
    ['Defense — “Now, defense:”', 'Numbered answers to their standards.'],
    ['Remedy', 'Aff: reject the team. Neg: reject the argument, not the team; reasonability.'],
  ],
  bySpeech: ['2AC: one line — the violation, 2–3 impacts, the remedy.', '2NC / 1AR: the full skeleton, 2–5 standards, short AT blocks.', '2NR / 2AR: interp, “our offense comes first”, defense, then the frame.'],
  standards: [
    ['Arbitrariness', 'Theory moves the goalposts after the 1NC.'], ['Predictability', 'Does it have a basis in the resolution?'],
    ['Aff ground', 'It steals the 1AC and fiats away deficits.'], ['Neg ground / flex', 'The neg needs generics against new affs.'],
    ['Functional limits', 'Forcing “fed key” warrants limits the aff.'], ['Logic', 'The net benefit proves a real opportunity cost.'],
    ['Education', 'Is it a core controversy in the literature?'], ['Reciprocity', 'The aff gets fiat, so the neg should too.'],
    ['Real world', 'Do policymakers actually debate this?'], ['Clash', 'Does the interp force engagement?'],
    ['Reasonability vs. competing interps', 'Good enough, or the best rule?'], ['Deterrence', 'Reject the team, or just the argument?'],
  ],
};
const CUTTING = [
  'A card is three parts: tag (the claim), cite (author, quals, date, title, URL), and the text.',
  'Card text is the source’s exact words, with its paragraph breaks. Never cut from a summary or search snippet.',
  'Layer 1 — underline what supports the tag. Layer 2 — highlight what you read aloud. Layer 3 — box the key words.',
  'Uniqueness cards run short; impact and internal-link cards carry the most highlighting.',
  'Tags must say what the card actually argues. Strategic is fine; overclaiming isn’t.',
  'Database cards (Logos, Haku) are someone else’s cut — keep their credit, check against the source, recut.',
];

/* ---------- map templates (x, y in world units) ---------- */
const TEMPLATES = {
  blank: { name: 'Blank board', nodes: [], edges: [] },
  aff: { name: 'Aff — 1AC', nodes: [
      ['p', 'topic', 'Plan text', 420, 40, 'Thus: the USFG should …'],
      ['a1', 'aff', 'Advantage 1', 120, 200, 'Uniqueness → link → internal link → impact'],
      ['u1', 'card', 'Uniqueness: status quo failing now', 0, 360, '[CUT] most recent evidence'],
      ['l1', 'card', 'Link / internal link', 0, 500, ''],
      ['i1', 'card', 'Impact → extinction / nuclear war', 0, 640, ''],
      ['a2', 'aff', 'Advantage 2', 720, 200, ''],
      ['i2', 'card', 'Impact', 760, 380, ''],
      ['s', 'aff', 'Solvency: the plan solves', 420, 360, 'Mechanism, only the plan, funding'],
      ['pre', 'question', 'Pre-empts: CPs, DAs, impact turns', 420, 540, ''],
    ], edges: [['a1', 'p'], ['a2', 'p'], ['u1', 'a1'], ['l1', 'a1'], ['i1', 'a1'], ['i2', 'a2'], ['s', 'p'], ['pre', 's', 'answer']] },
  da: { name: 'Disadvantage', nodes: [
      ['da', 'topic', 'DA name', 380, 30, 'Uniqueness · link · internal link · impact'],
      ['u', 'neg', 'Uniqueness', 40, 200, ''], ['l', 'neg', 'Link', 300, 200, ''], ['il', 'neg', 'Internal link', 560, 200, ''], ['i', 'neg', 'Impact', 820, 200, ''],
      ['ov', 'note', 'Block overview: impact calculus + turns case', 380, 360, ''],
      ['a1', 'aff', '2AC: non-unique / thumpers', 40, 480, ''], ['a2', 'aff', '2AC: no link / link turn', 300, 480, ''],
      ['a3', 'aff', '2AC: impact defense / turn', 820, 480, ''],
    ], edges: [['u', 'da'], ['l', 'da'], ['il', 'da'], ['i', 'da'], ['a1', 'u', 'answer'], ['a2', 'l', 'answer'], ['a3', 'i', 'answer']] },
  cp: { name: 'Counterplan', nodes: [
      ['cp', 'topic', 'CP text', 380, 30, 'What the neg does instead'],
      ['sol', 'neg', 'Solvency / function card', 80, 200, ''], ['nb', 'neg', 'Net benefit → impact', 680, 200, ''],
      ['comp', 'question', 'Competition: functional / textual?', 380, 220, ''],
      ['p1', 'aff', 'Perm do both', 120, 420, ''], ['p2', 'aff', 'Perm do the CP', 380, 420, ''], ['def', 'aff', 'Solvency deficits', 640, 420, ''],
      ['th', 'note', 'Theory: condo, PICs, process, multi-actor', 380, 580, ''],
    ], edges: [['sol', 'cp'], ['nb', 'cp'], ['comp', 'cp'], ['p1', 'comp', 'answer'], ['p2', 'comp', 'answer'], ['def', 'sol', 'answer']] },
  k: { name: 'Kritik', nodes: [
      ['k', 'topic', 'K name', 380, 30, ''],
      ['l', 'neg', 'Link(s)', 40, 200, 'To the aff’s assumptions, reps or method'], ['i', 'neg', 'Impact', 300, 200, ''],
      ['alt', 'neg', 'Alternative', 560, 200, ''], ['fw', 'neg', 'Framework / role of the ballot', 820, 200, ''],
      ['p', 'aff', 'Perm: plan + alt', 560, 400, ''], ['nl', 'aff', 'No link / link turn', 40, 400, ''], ['afw', 'aff', 'Aff framework: weigh the plan', 820, 400, ''],
      ['co', 'aff', 'Case outweighs', 300, 400, ''],
    ], edges: [['l', 'k'], ['i', 'k'], ['alt', 'k'], ['fw', 'k'], ['p', 'alt', 'answer'], ['nl', 'l', 'answer'], ['afw', 'fw', 'answer'], ['co', 'i', 'answer']] },
  t: { name: 'Topicality', nodes: [
      ['t', 'topic', 'T — [word]', 380, 30, ''],
      ['in', 'neg', 'Interpretation (definition card)', 40, 200, ''], ['v', 'neg', 'Violation', 300, 200, ''],
      ['st', 'neg', 'Standards: limits, ground, predictability', 560, 200, ''], ['vo', 'neg', 'Voters: fairness, education', 820, 200, ''],
      ['wm', 'aff', 'We meet', 300, 400, ''], ['ci', 'aff', 'Counter-interpretation', 40, 400, ''], ['r', 'aff', 'Reasonability', 820, 400, ''],
    ], edges: [['in', 't'], ['v', 't'], ['st', 't'], ['vo', 't'], ['wm', 'v', 'answer'], ['ci', 'in', 'answer'], ['r', 'vo', 'answer']] },
  theory: { name: 'Theory', nodes: [
      ['th', 'topic', 'Theory — [what’s illegitimate]', 380, 30, ''],
      ['in', 'neg', 'Interpretation', 40, 200, ''], ['v', 'neg', 'Violation / we meet', 300, 200, ''],
      ['st', 'neg', 'Standards — Prefer it:', 560, 200, ''], ['r', 'neg', 'Remedy', 820, 200, ''],
      ['d', 'aff', 'Now, defense:', 560, 400, ''],
    ], edges: [['in', 'th'], ['v', 'th'], ['st', 'th'], ['r', 'th'], ['d', 'st', 'answer']] },
  opp: { name: 'Opponent prep', nodes: [
      ['team', 'topic', 'Opponent — school / team', 380, 30, 'Check their disclosure on the caselist'],
      ['aff', 'aff', 'Their aff: plan, advantages', 60, 200, ''], ['neg', 'neg', 'Their neg: past 2NRs', 700, 200, ''],
      ['s1', 'question', 'Strategy vs. their aff', 60, 400, ''], ['s2', 'question', 'Answers to their best 2NR', 700, 400, ''],
      ['j', 'note', 'Judge preferences', 380, 300, ''],
    ], edges: [['aff', 'team'], ['neg', 'team'], ['s1', 'aff', 'answer'], ['s2', 'neg', 'answer']] },
};
