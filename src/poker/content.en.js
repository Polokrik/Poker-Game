// Course content in English. Cards are written [As] [Kh] [Td]... and drawn by src/ui/rich.js. Same structure as content.fr.js.
export const CHAPTERS = [
{ id: 1, title: 'The basics', lessons: [
  { t: 'How the game works', h: `<p>Texas Hold’em is played by 2 to 10 players with a 52-card deck. Each player gets 2 private cards and shares 5 community cards. The goal: make the best 5-card hand out of the 7 available.</p>
   <p>A hand has 4 stages: <b>preflop</b> (2 private cards), <b>flop</b> (3 cards), <b>turn</b> (1 card), <b>river</b> (1 card), then a <b>showdown</b> if at least 2 players are left.</p>` },
  { t: 'Hand rankings', h: `<ol>
   <li>Royal flush <span class="cards"> [Ac][Kc][Qc][Jc][Tc]</span></li>
   <li>Straight flush <span class="cards">[Jc][Tc][9c][8c][7c]</span></li>
   <li>Four of a kind <span class="cards">[4c][4s][4d][4h]</span></li>
   <li>Full house <span class="cards">[3c][3s][3d][7h][7c]</span></li>
   <li>Flush <span class="cards">[Kd][Jd][7d][5d][3d]</span></li>
   <li>Straight <span class="cards">[6s][5s][4d][3d][2h]</span></li>
   <li>Three of a kind</li><li>Two pair</li><li>Pair</li><li>High card</li></ol>
   <div class="key"><b>Remember:</b> no suit outranks another. When two hands are equal, the kickers (side cards) break the tie.</div>` },
  { t: 'Positions', h: `<p>Acting last means having more information. It is the most lasting edge in poker.</p>
   <ul><li><b>UTG</b> (under the gun): first to act preflop, the toughest seat.</li><li><b>MP</b>: middle position.</li><li><b>CO (cutoff)</b>: second to last, a good seat.</li><li><b>BTN (button)</b>: acts last after the flop, the most profitable seat.</li><li><b>SB / BB</b>: the forced blinds. The BB acts last preflop, but both act first after the flop.</li></ul>` },
  { t: 'The actions', h: `<ul><li><b>Check</b>: pass, only if nobody has bet.</li><li><b>Call</b>: match the bet.</li><li><b>Raise</b>: increase the bet.</li><li><b>Fold</b>: give up the hand.</li></ul>` }
]},
{ id: 2, title: 'Preflop strategy', lessons: [
  { t: 'Being selective', h: `<p>A winning strategy folds more than 70% of hands preflop. Patience is the first skill to learn.</p>` },
  { t: 'Which hands to open', h: `<p>When nobody has bet yet, here is what the pros raise, seat by seat. Each line adds to the one before.</p>
   <ul><li><b>UTG</b>, 18% of hands: pairs from 33 up, every suited ace, K8s, Q9s, J9s and suited connectors from 54s up; offsuit AT and KQ or better.</li><li><b>MP</b>, 21%: 22, K7s, Q8s, T8s, offsuit KJ and QJ.</li><li><b>CO</b>, 29%: K5s, Q6s, J7s, 97s, 86s; offsuit A8, KT, QT and JT.</li><li><b>BTN</b>, 44%: every suited king, almost every suited queen, almost every ace, offsuit K8, Q9, J9 and 98.</li></ul>
   <p>These numbers come from 10,000 hands that pros played against Pluribus, an artificial intelligence, in 2019. The details are in the <a href="#/ranges">starting hand chart</a>, which is also what grades your decisions at the table. T stands for 10, s for suited, o for offsuit.</p>
   <div class="key"><b>Remember:</b> the closer you are to the button, the more hands you can play, because you will act last after the flop.</div>` },
  { t: 'Types of hands', h: `<ul><li><b>Big pairs</b> (AA to TT): always raise. <span class="cards sm">[As][Ah]</span> is never folded preflop.</li><li><b>Medium pairs</b> (99-66): open from anywhere, and hope to flop a set (set mining).</li><li><b>Small pairs</b> (55-22): open them too, but let go if the flop brings nothing.</li><li><b>Suited connectors</b> <span class="cards sm">[8h][7h]</span>: can make straights and flushes, better in position.</li><li><b>Trash hands</b> (Q5o, J6o, 72o): never open.</li></ul>` },
  { t: 'Playing the blinds', h: `<p>The blinds are out of position after the flop. Against an open, the SB should mostly 3-bet or fold rather than just call. The BB defends more hands because it has already put money in, but it stays selective.</p>` },
  { t: 'Limps, 3-bets, sizing', h: `<ul><li><b>Limping</b> (calling the BB without raising) is almost always a mistake: raise or fold. The one exception is the small blind, where pros limp one time in four.</li><li><b>3-bet</b>: a raise over an open, for value or as a bluff.</li><li><b>Standard open</b>: 2.5 to 3 big blinds.</li></ul>` }
]},
{ id: 3, title: 'Postflop strategy', lessons: [
  { t: 'Board texture', h: `<p><b>Wet board</b> (connected, suited): <span class="cards sm">[9h][8h][7c]</span>. Many possible draws. Bet big to make the draws pay.</p>
   <p><b>Dry board</b>: <span class="cards sm">[Ks][7d][2c]</span>. Few draws. A small bet (⅓ to ½ pot) is enough.</p>` },
  { t: 'Bet sizing', h: `<ul><li>Bet enough that chasing a draw loses money for your opponent.</li><li>Wet board: ⅔ pot to full pot.</li><li>Dry board: ⅓ to ½ pot.</li><li><b>Overbet</b> (120-130% of the pot): polarized, either the nuts or a bluff.</li></ul>` },
  { t: 'The c-bet', h: `<p>Continuation bet: the preflop raiser bets the flop. Useful when the board favors your range. Do not do it every time: choose based on the texture and the opponent.</p>` },
  { t: 'Value, bluff, semi-bluff', h: `<ul><li><b>Value bet</b>: betting a strong hand to get called by worse.</li><li><b>Bluff</b>: betting a weak hand to make better hands fold.</li><li><b>Semi-bluff</b>: betting with a draw. Two ways to win: your opponent folds, or you hit.</li></ul>` },
  { t: 'Adapting to your opponent', h: `<ul><li><b>Calling station</b> (calls too much): no bluffs, big value bets.</li><li><b>Nit</b> (too tight): steal their blinds, fold when they raise.</li><li><b>Maniac</b> (raises everything): check your good hands, let them bet, call more often.</li><li><b>Blockers</b>: your cards remove some hands your opponent could have. Great for picking your bluffs.</li></ul><p>The <b>Club</b> table brings these characters together. Tap a player to see their habits and guess their profile.</p>` }
]},
{ id: 4, title: 'Math', lessons: [
  { t: 'Pot odds', h: `<p>Equity needed = Call ÷ (Pot + Call).</p>
   <div class="key"><b>Example:</b> the pot is 100 and your opponent bets 50. You pay 50 for a final pot of 200: 50/200 = <b>25%</b>. If your equity is above 25%, calling makes money.</div>` },
  { t: 'The rule of 2 and 4', h: `<p>On the flop: outs × 4. On the turn: outs × 2.</p>
   <ul><li>Flush draw: 9 outs, ~36% on the flop, ~18% on the turn</li><li>Open-ended straight draw: 8 outs, ~32% / ~16%</li><li>Gutshot: 4 outs, ~16% / ~8%</li><li>Two overcards: 6 outs, ~24% / ~12%</li></ul>` },
  { t: 'Expected value (EV)', h: `<p>EV = (% win × gain) − (% lose × loss). Look for +EV decisions. The result of a single hand proves nothing, only the long run counts.</p>` },
  { t: 'Implied odds', h: `<p>This adds the money you will win on later streets if you hit. It justifies a slightly losing call when your opponent pays off big bets or when your hand is well hidden (a set with a small pair).</p>` },
  { t: 'Counting combos', h: `<p>There are 1,326 starting combinations. A pair = 6 combos, an unpaired hand = 16 (4 suited + 12 offsuit). With one card of the pair on the board, 3 combos are left; with two, 1 combo.</p>` },
  { t: 'MDF and SPR', h: `<p><b>MDF</b> (minimum defense frequency) = Pot ÷ (Pot + Bet): the smallest part of your range you must continue with so that bluffing you is not automatically profitable.</p>
   <p><b>SPR</b> (stack-to-pot ratio) = remaining stack ÷ pot on the flop. &lt;4: committed with top pair or better. 4 to 10: careful with marginal hands. &gt;10: you need something very strong to put your whole stack in.</p>` }
]},
{ id: 5, title: 'Advanced concepts', lessons: [
  { t: 'Player types', h: `<ul><li><b>TAG</b> (tight-aggressive): the solid standard.</li><li><b>LAG</b> (loose-aggressive): bluffs a lot. Trap them with strong hands.</li><li><b>Calling station</b>: never bluff, bet for value without mercy.</li><li><b>Nit</b>: respect their raises.</li><li><b>Maniac</b>: hold solid hands and let them beat themselves.</li></ul>` },
  { t: 'GTO and exploitation', h: `<p><b>GTO</b> is a balanced strategy that cannot be exploited, a safe base against unknown players. <b>Exploitation</b> moves away from GTO to punish a specific weakness, and pays very well at low stakes. In practice: master the fundamentals, then exploit the leaks you spot.</p>` },
  { t: 'Sklansky’s fundamental theorem', h: `<p>Every time you play a hand differently from the way you would play it if you could see your opponents’ cards, they gain. Every time you play it the same way, they lose. The whole game comes down to making fewer mistakes than the others.</p>` },
  { t: 'Tournaments', h: `<ul><li><b>ICM</b>: in a tournament, chips do not have a linear value. Play tighter near the pay jumps.</li><li><b>Bubble</b>: the next player out wins nothing. Attack the tight players.</li><li><b>Push/fold</b>: below 10 big blinds, all-in or fold.</li></ul>` },
  { t: 'Rake and variants', h: `<p>The rake is the fee taken from each pot. It weighs heavily at micro stakes: play a little tighter.</p>
   <p><b>PLO</b>: 4 private cards, of which you use exactly 2, with exactly 3 from the board. <b>Short deck</b>: 36 cards, and a flush beats a full house.</p>` }
]},
{ id: 6, title: 'Mindset and bankroll', lessons: [
  { t: 'Tilt', h: `<p>Tilt is when frustration takes over from logic. Nothing destroys winnings faster.</p>
   <ul><li>Judge your decisions, not your results.</li><li>After a big loss, take a 5 to 10 minute break.</li><li>Know your triggers: bad beats, coolers, losing streaks.</li></ul>` },
  { t: 'Bankroll management', h: `<ul><li>Cash games: 50 buy-ins for your stakes.</li><li>Tournaments: 100 buy-ins or more.</li><li>Move up only when your bankroll allows it, move down when things go badly.</li><li>Never play with money you need.</li></ul>` },
  { t: 'A study routine', h: `<ol><li>Play a session (1-2 hours).</li><li>Study a single concept.</li><li>Play again and apply it.</li><li>Review the biggest pots you lost.</li><li>Repeat.</li></ol>
   <div class="key"><b>Session review:</b> for each big loss, ask yourself which information you ignored.</div>` },
  { t: 'Live etiquette', h: `<ul><li>Say your action out loud before moving your chips.</li><li>Do not splash your chips into the pot.</li><li>Let the dealer handle the pot.</li></ul>` }
]}
];

// type: mc | tf | ordering. a = index (mc) or boolean (tf); items in the right order (ordering)
export const QUESTIONS = [
{ c:1, d:'beginner', type:'mc', q:'Which hand beats a full house?', o:['Flush','Four of a kind','Straight','Three of a kind'], a:1, e:'Four of a kind ranks above a full house.' },
{ c:1, d:'beginner', type:'tf', q:'Suits (♠♥♦♣) are used to break ties between equal hands.', a:false, e:'No suit outranks another. The kickers break the tie.' },
{ c:1, d:'beginner', type:'ordering', q:'Rank these from strongest to weakest.', items:['Full house','Flush','Straight','Two pair'], e:'Full house > Flush > Straight > Two pair.' },
{ c:1, d:'intermediate', type:'mc', q:'What is the best position after the flop?', o:['UTG','Big blind','Button','Small blind'], a:2, e:'The button acts last on every street after the flop.' },
{ c:1, d:'beginner', type:'mc', q:'How many community cards are there in total?', o:['3','4','5','7'], a:2, e:'3 on the flop, 1 on the turn, 1 on the river.' },
{ c:1, d:'intermediate', type:'mc', q:'Who acts first after the flop?', o:['UTG','The small blind (if still in the hand)','The button','Always the big blind'], a:1, e:'After the flop, the first player still in the hand to the left of the button acts first, so usually the SB.' },
{ c:2, d:'beginner', type:'mc', q:'You are UTG with [Js][7d]. What do you do?', o:['Raise','Limp','Fold','Go all-in'], a:2, e:'J7 offsuit is a trash hand, especially UTG.' },
{ c:2, d:'beginner', type:'mc', q:'What share of hands does a winning strategy fold preflop?', o:['Less than 30%','About 50%','More than 70%','Almost none'], a:2, e:'Preflop discipline is the foundation of winning play.' },
{ c:2, d:'beginner', type:'tf', q:'Limping is generally a good strategy.', a:false, e:'Almost always a mistake: raise or fold.' },
{ c:2, d:'intermediate', type:'mc', q:'What is a standard opening size?', o:['Min-raise','2.5 to 3 BB','8 BB','All-in'], a:1, e:'2.5 to 3 big blinds from most positions.' },
{ c:2, d:'intermediate', type:'mc', q:'Facing an open, what should the SB mostly do?', o:['Call','3-bet or fold','Limp','Check'], a:1, e:'Out of position, just calling often loses money.' },
{ c:2, d:'beginner', type:'mc', q:'What do you do with [As][Ah] preflop?', o:['Fold to a raise','Always play it strongly','Always limp to trap','It depends on the button'], a:1, e:'It is the best starting hand, never folded preflop.' },
{ c:3, d:'beginner', type:'mc', q:'The board is [9h][8h][7c]. This board is...', o:['Dry','Wet / connected','Paired','Empty'], a:1, e:'Many straight and flush draws.' },
{ c:3, d:'intermediate', type:'mc', q:'You have top pair against a calling station. You...', o:['Bluff','Bet big for value','Always check','Fold'], a:1, e:'They call too much: get the most value.' },
{ c:3, d:'beginner', type:'mc', q:'What is a semi-bluff?', o:['A bluff with nothing','Betting a draw that can improve','A check-raise','A minimum bet'], a:1, e:'Two ways to win: they fold, or you improve.' },
{ c:3, d:'intermediate', type:'mc', q:'Dry board [Ks][7d][2c]: which bet works well?', o:['Overbet','⅓ to ½ pot','All-in','No bet'], a:1, e:'Few draws: a small bet is enough.' },
{ c:3, d:'advanced', type:'tf', q:'You should c-bet 100% of flops.', a:false, e:'Choose your spots based on the texture and the opponent.' },
{ c:4, d:'beginner', type:'mc', q:'The pot is 100 and your opponent bets 50. What equity do you need to call?', o:['25%','33%','50%','20%'], a:0, e:'The pot holds 150 after the bet. You pay 50 for a final pot of 200: 50/200 = 25%.' },
{ c:4, d:'beginner', type:'mc', q:'Flush draw on the flop (9 outs), rule of 4:', o:['~18%','~27%','~36%','~45%'], a:2, e:'9 × 4 = 36%.' },
{ c:4, d:'beginner', type:'mc', q:'How many combos make a pair of queens?', o:['4','6','12','16'], a:1, e:'6 combinations.' },
{ c:4, d:'intermediate', type:'mc', q:'Half-pot bet. What is the MDF?', o:['33%','50%','67%','75%'], a:2, e:'Pot / (Pot + Bet) = 1 / 1.5 ≈ 67%.' },
{ c:4, d:'intermediate', type:'mc', q:'SPR of 2 on the flop with top pair. You are...', o:['Barely committed','Probably committed','Forced to fold','Unaffected'], a:1, e:'Low SPR: top pair or better is usually enough to get all-in.' },
{ c:4, d:'advanced', type:'mc', q:'How many combos of AKo are there?', o:['4','6','12','16'], a:2, e:'12 offsuit. With the 4 suited ones, AK has 16 combos.' },
{ c:5, d:'beginner', type:'mc', q:'Which type of player should you NEVER bluff?', o:['Nit','Calling station','TAG','LAG'], a:1, e:'They do not fold.' },
{ c:5, d:'beginner', type:'mc', q:'ICM stands for:', o:['Independent Chip Model','Internal Chip Method','Instant Cash Mode','Initial Card Matrix'], a:0, e:'Independent Chip Model.' },
{ c:5, d:'intermediate', type:'mc', q:'GTO is:', o:['A bluffing style','A balanced, unexploitable strategy','For tournaments only','A piece of software'], a:1, e:'A safe base against unknown players.' },
{ c:5, d:'intermediate', type:'mc', q:'Below 10 BB in a tournament:', o:['Limp','Min-raise','All-in or fold','Always call'], a:2, e:'Push/fold.' },
{ c:5, d:'advanced', type:'mc', q:'In PLO, you use:', o:['0 to 2 private cards','Exactly 2 private cards + 3 from the board','Exactly 1 private card','All your private cards'], a:1, e:'The 2 + 3 rule is mandatory.' },
{ c:6, d:'beginner', type:'mc', q:'How many buy-ins for cash games?', o:['5','20','50','500'], a:2, e:'About 50 buy-ins for your stakes.' },
{ c:6, d:'beginner', type:'tf', q:'A bad result on one hand proves a bad decision.', a:false, e:'Judge the process, not the result.' },
{ c:6, d:'beginner', type:'mc', q:'After a big bad beat, you should:', o:['Play bigger','Take a short break','Switch tables without thinking','Have a drink'], a:1, e:'Stepping away for 5 to 10 minutes prevents tilt.' },
{ c:6, d:'intermediate', type:'mc', q:'Which hands should you review first?', o:['The biggest pots you lost','The hands you won','None','Only the all-ins'], a:0, e:'That is where the biggest leaks hide.' }
];

export const LEGENDS = [
{ n:'Doyle Brunson, 10-2', y:'1976 and 1977', who:'WSOP Main Event',
  s:'Brunson wins the Main Event two years in a row, taking the last hand both times with 10-2. Players still call it “the Doyle Brunson”.',
  l:'A weak hand can win, but that is not what makes it playable. Out of position, it would lose money in the long run. Legends remember their luck, not their leaks.' },
{ n:'Johnny Chan against Erik Seidel', y:'1988', who:'WSOP Main Event, heads-up',
  s:'Chan flops a straight and just checks. Seidel, with a pair of queens, ends up moving all-in, and Chan only has to call. The scene appears in the movie Rounders.',
  l:'Trapping and patience: against an opponent who likes to bet, slowing down with a very strong hand can win their whole stack.' },
{ n:'Stu Ungar, three Main Events', y:'1980, 1981, 1997', who:'WSOP',
  s:'Ungar wins the Main Event three times, with a very aggressive style and rare reading skills. Only Johnny Moss has as many titles. His personal life ended in hardship.',
  l:'Raw talent replaces neither mental balance nor bankroll management, both covered in chapter 6.' },
{ n:'Chris Moneymaker', y:'2003', who:'WSOP Main Event',
  s:'An amateur who qualified through an $86 online satellite, Moneymaker wins the Main Event and sets off the “poker boom”. One of his most famous bluffs: all-in on the river against Sam Farha with just king high.',
  l:'A bluff works because it tells a story that fits the rest of the hand.' },
{ n:'Tom Dwan, “durrrr”', y:'2000s-2010s', who:'Very high stakes online games',
  s:'Dwan became famous for an ultra-aggressive online style, with very high variance bluffs.',
  l:'Maximum aggression requires a solid grasp of your opponents’ ranges. Without it, it is just risk.' },
{ n:'Phil Ivey', y:'2000s-2020s', who:'Multiple WSOP bracelets, cash games',
  s:'Seen by many as one of the most complete players ever: reading people, flexibility, feel for the game.',
  l:'Adaptation: a complete player changes plans to suit the opponent rather than sticking to one style.' }
];

export const EXPERTS = [
{ n: 'Doyle Brunson', d: 'Super/System (1978)', i: 'One of the first strategy books written by top players. It spread the idea that measured aggression pays more than passive caution.', a: 'Enter pots by raising, not by calling: you win by making others fold, not only by holding the best hand.' },
{ n: 'David Sklansky', d: 'The Theory of Poker (1987)', i: 'Sets out the fundamental theorem: every decision is measured against what you would do if you could see your opponent’s cards.', a: 'Before each decision, ask yourself “which hands am I ahead of?” rather than “is my hand good?”.' },
{ n: 'Dan Harrington', d: 'Harrington on Hold’em (2004-2006), 1995 Main Event winner', i: 'Popularizes the M ratio, named after Paul Magriel, for tournaments: your stack divided by the cost of one round of blinds and antes. It measures how long you can wait.', a: 'M below 10: play faster and more hands. M below 5: all-in or fold.' },
{ n: 'Daniel Negreanu', d: '“Small ball” style, twice WSOP Player of the Year (2004 and 2013)', i: 'Small bets, controlled pots, sharp reads: you avoid risking your whole stack without the best cards.', a: 'With an average hand, keep the pot small instead of building it. Save the big pots for the big hands.' },
{ n: 'Annie Duke', d: 'Thinking in Bets (2018)', i: 'Brings the idea of “resulting” to a wide audience: judging a decision by its outcome rather than its quality.', a: 'After losing a hand, go back over what you knew at the time, not the card that fell.' },
{ n: 'The solver era', d: 'Since the mid-2010s', i: 'Solvers (GTO software) revealed counterintuitive lines: smaller bets, more checks, more well-chosen bluffs. Reference strategies now come from computation as much as from intuition.', a: 'Learn the broad trends (frequencies, sizes) rather than ranges by heart: that is what carries over from one spot to another.' }
];
