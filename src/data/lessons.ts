export type Step = {
  title: string; text: string[]; fen?: string; side?: 'w' | 'b'; arrows?: [string, string][];
  /** Moves in SAN. The player plays the 1st, 3rd, 5th… and the board answers. */
  solve?: { line: string[]; also?: string[]; ask: string; hint: string; done: string; wrong?: Record<string, string> };
  quiz?: { ask: string; options: string[]; answer: number; why: string };
  playout?: { goal: 'win' | 'draw'; ask: string };
};
export type Lesson = { id: string; title: string; blurb: string; level: 'Foundations' | 'Tactics' | 'Attack' | 'Endgames' | 'Strategy'; minutes: number; theme?: string; cover: string; steps: Step[] };

export const LESSONS: Lesson[] = [
  {
    id: 'rules', title: 'The rules that catch people out', level: 'Foundations', minutes: 5, blurb: 'En passant, castling, promotion and the stalemate that throws away a won game.',
    cover: '7k/5K2/8/6Q1/8/8/8/8 w - - 0 1',
    steps: [
      { title: 'A pawn can be taken as it passes', text: ['Black has just pushed a pawn two squares, from f7 to f5, landing beside your pawn on e5. For one move only, you may capture it as if it had moved a single square.', 'If you wait, the right is gone.'], fen: 'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3', arrows: [['f7', 'f5']],
        solve: { line: ['exf6'], ask: 'Capture the pawn en passant.', hint: 'Your e-pawn moves diagonally to the square the black pawn skipped.', done: 'Your pawn lands on f6 and the pawn on f5 comes off the board.' } },
      { title: 'Castling has three conditions', text: ['The king moves two squares and the rook jumps over it. It is allowed when neither piece has moved, nothing stands between them, and the king does not start on, cross or land on an attacked square.', 'The rook may be attacked. Only the king matters.'], fen: 'r3k2r/pppq1ppp/2npbn2/4p3/4P3/2NPBN2/PPPQ1PPP/R3KB1R w KQkq - 0 8',
        quiz: { ask: 'White wants to castle kingside right now. What is stopping it?', options: ['The king is in check', 'The bishop on f1 is in the way', 'Black controls g1', 'Nothing, it is legal'], answer: 1, why: 'Every square between king and rook must be empty. Move the bishop first. Queenside is open already: a1 to e1 is clear.' } },
      { title: 'You do not have to take a queen', text: ['A pawn that reaches the last rank can become any piece. Nearly always that is a queen, but a knight attacks squares a queen cannot.'], fen: '8/q1P1k1pp/5p2/8/8/8/5PPP/6K1 w - - 0 1',
        solve: { line: ['c8=N+', 'Kd7', 'Nxa7'], ask: 'Promote, and win the black queen.', hint: 'Which piece on c8 would attack both e7 and a7?', done: 'The new knight checks the king and hits the queen at once. A new queen would have lost to ...Qa1+ and mate.', wrong: { 'c8=Q': 'Black answers ...Qa1+ and mates you on the back rank. Look for a piece that attacks e7 and a7 together, with check.' } } },
      { title: 'Stalemate is a draw, not a win', text: ['If the side to move is not in check and has no legal move, the game is drawn at once. It is the most common way to spoil a won endgame.', 'Before every quiet move with a big lead, ask: does my opponent still have a move?'], fen: '7k/8/5K2/8/8/8/6Q1/8 w - - 0 1',
        quiz: { ask: 'Which move would throw the win away?', options: ['Qg7, checkmate', 'Qg6, boxing the king in', 'Qh1+', 'Qa8+'], answer: 1, why: 'After Qg6 the black king is not in check, but the queen covers g8, g7 and h7. That is stalemate. Qg7 is mate.' } },
      { title: 'Finish it', text: ['Same position. Use the queen with the king right beside her.'], fen: '7k/8/5K2/8/8/8/6Q1/8 w - - 0 1', solve: { line: ['Qg7#'], ask: 'Checkmate in one.', hint: 'Your king already guards g7.', done: 'Checkmate. The king protects the queen, so she cannot be taken.' } },
    ],
  },
  {
    id: 'openings', title: 'What an opening is for', level: 'Foundations', minutes: 6, blurb: 'Three jobs to finish in ten moves, and how to meet an early queen raid.',
    cover: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', theme: 'opening',
    steps: [
      { title: 'Three jobs', text: ['Before you learn a single named opening, learn what they all try to do: take space in the centre, bring out the knights and bishops, and get the king safe.', 'If your move does one of those jobs and drops nothing, it is rarely bad.'], fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', arrows: [['f3', 'e5'], ['c4', 'f7'], ['e1', 'g1']],
        quiz: { ask: 'White has moved a pawn, a knight and a bishop. Which move does the third job straight away?', options: ['h3', 'O-O', 'Qe2', 'a4'], answer: 1, why: 'Castling tucks the king away and brings the rook towards the centre. One move, two improvements.' } },
      { title: 'Strike in the centre', text: ['Development matters because it makes central breaks work. Here White is ready to build a pawn centre with c3 and d4.'], fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 1 5',
        solve: { line: ['d4'], also: ['d3', 'O-O'], ask: 'Play the central break that c3 prepared.', hint: 'It attacks the bishop on c5 and the pawn on e5 at once.', done: 'Now the c-pawn can recapture on d4, and White keeps a pawn in the centre.' } },
      { title: 'The early queen', text: ['White has brought the queen out on move two and threatens mate on f7. Beginners panic; stronger players develop with gain of time.', 'You are Black. Stop the mate and make the queen move again.'], side: 'b', fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', arrows: [['h5', 'f7'], ['c4', 'f7']],
        solve: { line: ['g6'], also: ['Qe7', 'Qf6'], ask: 'Meet the threat of Qxf7 mate.', hint: 'A pawn move attacks the queen and blocks her path.', done: 'The queen has to move again while Black gets ready for ...Nf6 and ...Bg7.', wrong: { Nf6: 'That is the move White is hoping for: Qxf7 is checkmate.', d6: 'This does not guard f7. Qxf7 is still mate.' } } },
      { title: 'Count the developed pieces', text: ['After ...g6 White usually plays Qf3, threatening f7 again. Black answers with ...Nf6 and is already the better developed side.', 'That is the cost of bringing the queen out early and moving her twice. You do not need to punish it; just keep developing.'], side: 'b', fen: 'r1bqkbnr/pppp1p1p/2n3p1/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 1 4',
        solve: { line: ['Nf6'], ask: 'Block the queen and develop.', hint: 'The knight belongs on the f-file here.', done: 'Black has two knights out and White has a queen on the knight\'s best square.' } },
    ],
  },
  {
    id: 'scan', title: 'Checks, captures, threats', level: 'Foundations', minutes: 5, blurb: 'A ten-second scan that stops most blunders and finds most tactics.', theme: 'hangingPiece',
    cover: '2r3k1/5ppp/8/8/8/1q6/3Q1PPP/3R2K1 w - - 0 1',
    steps: [
      { title: 'The scan', text: ['On every move, for both sides, look at the forcing moves first: checks, then captures, then threats. Forcing moves leave few replies, so you can see further.', 'Do it for your opponent before you do it for yourself.'], fen: '2r3k1/5ppp/8/8/8/1q6/3Q1PPP/3R2K1 w - - 0 1', arrows: [['b3', 'd1'], ['c8', 'c1']],
        quiz: { ask: 'White to move. Which check is worth looking at first?', options: ['There are no checks', 'Qd8+, although it gives up the queen', 'Qh6', 'Rc1'], answer: 1, why: 'A check that looks absurd still gets looked at, because the opponent has almost no replies.' } },
      { title: 'Follow it through', text: ['Black has only one legal reply to the check. See what the board looks like afterwards.'], fen: '2r3k1/5ppp/8/8/8/1q6/3Q1PPP/3R2K1 w - - 0 1',
        solve: { line: ['Qd8+', 'Rxd8', 'Rxd8#'], ask: 'Play the forcing line to the end.', hint: 'The rook on c8 is the only guard of the back rank.', done: 'The scan found it in seconds: one check, one reply, checkmate.' } },
      { title: 'Now scan for them', text: ['Black\'s last move was ...Bd6-e5. Before replying, ask what it lets you do. Two black pieces are working together; what if one of them goes?'], fen: '6k1/pp3ppp/2n5/1B2b3/8/8/PP3PPP/4R1K1 w - - 0 1',
        solve: { line: ['Bxc6', 'bxc6', 'Rxe5'], ask: 'Win a piece.', hint: 'What is protecting the bishop on e5?', done: 'Capture the defender first and the bishop is left with nobody to guard it.', wrong: { 'Rxe5': 'The knight on c6 recaptures. Deal with the knight first.' } } },
      { title: 'Make it a habit', text: ['Most games below master level are decided by a move that failed this scan. Before you let go of a piece, spend one breath on: what checks, captures and threats does my opponent have after this?'],
        quiz: { ask: 'When should you scan for your opponent\'s forcing moves?', options: ['Only when you feel in danger', 'After choosing your move, before playing it', 'At the start of the game', 'When you are short of time'], answer: 1, why: 'Your chosen move changes the position. The scan has to be of the board as it will be, not as it is.' } },
    ],
  },
  {
    id: 'clock', title: 'Winning when you are low on time', level: 'Foundations', minutes: 5, blurb: 'Where to spend your clock, and how to play when it is nearly gone.', theme: 'hangingPiece',
    cover: '6k1/5pp1/7p/2r5/Q7/8/5PPP/6K1 w - - 0 1',
    steps: [
      { title: 'Spot the easy move', text: ['Black has just taken your knight on c3. You have forty moves still to play and four minutes left.', 'How long should this move take?'], fen: 'r1bqk2r/pppp1ppp/2n2n2/4p3/2B1P3/2b2N2/PPPP1PPP/R1BQ1RK1 w kq - 0 6',
        solve: { line: ['dxc3'], also: ['bxc3'], ask: 'Take back.', hint: 'Two pawns can do it. One of them also opens a bishop.', done: 'A recapture like this should take a few seconds. dxc3 opens your bishop as well.' } },
      { title: 'Spot the big decision', text: ['Now the choice changes the game for good. These are the moves that deserve your time.'],
        quiz: { ask: 'Which of these is worth a long think?', options: ['Taking back a piece', 'A pawn break that opens the centre', 'Castling in a quiet position', 'Moving out of a simple check'], answer: 1, why: 'You cannot take a pawn move back, and it changes every plan on the board.' } },
      { title: 'Safe beats best', text: ['You have a queen for a rook and fifteen seconds. Black threatens ...Rc1+ and your king has no exit.', 'You do not need the best move. You need one that cannot go wrong.'], fen: '6k1/5pp1/7p/2r5/Q7/8/5PPP/6K1 w - - 0 1',
        solve: { line: ['h3'], also: ['g3', 'h4', 'g4', 'f3', 'f4', 'Kf1', 'Qe8+', 'Qa8+', 'Qf4'], ask: 'Find a move that ends the danger.', hint: 'Give your king a square to go to.', done: 'Now the check on c1 is only a check. You keep your extra material, and you can play the next moves quickly.' } },
      { title: 'Stay calm in check', text: ['You have ten seconds left and Black gives check. Do not panic and do not grab your king.', 'First ask who guards the piece that is checking you.'], fen: '6k1/5ppp/8/8/8/8/1Q3PPP/2r3K1 w - - 0 1',
        solve: { line: ['Qxc1'], ask: 'Answer the check.', hint: 'Nobody guards the rook on c1.', done: 'When something is free, take it and move on.' } },
    ],
  },
  {
    id: 'forks', title: 'Forks', level: 'Tactics', minutes: 6, blurb: 'One piece, two targets, and the sacrifices that set it up.', theme: 'fork',
    cover: 'r3k2r/ppp2ppp/8/3N4/8/8/PPP2PPP/R3K2R w KQkq - 0 1',
    steps: [
      { title: 'Two targets, one move', text: ['A fork attacks two things at once. Your opponent can only save one of them. The strongest forks include the king, because a check has to be answered.'], fen: 'r3k2r/ppp2ppp/8/3N4/8/8/PPP2PPP/R3K2R w KQkq - 0 1',
        solve: { line: ['Nxc7+', 'Kd7', 'Nxa8'], ask: 'Fork the king and a rook.', hint: 'Which square attacks both e8 and a8?', done: 'From c7 a knight reaches a8 and e8. Remember that square; it decides thousands of games.' } },
      { title: 'Even a pawn can do it', text: ['Pawns are the cheapest forking piece, so nothing they attack can afford to be taken.'], fen: '4k3/ppp2ppp/8/2b1n3/8/2P5/PP1P1PPP/R5K1 w - - 0 1',
        solve: { line: ['d4'], ask: 'Attack both minor pieces.', hint: 'The c3 pawn is ready to support its neighbour.', done: 'Whichever piece moves, the other one falls.' } },
      { title: 'Force them onto the square', text: ['Often the fork is not there yet, and you have to make it. Here the knight would love to give check on e7, but the queen is not on a square it can reach.', 'What if you could choose where the queen stands?'], fen: '6k1/p2q1ppp/8/3N4/8/8/5PPP/2R3K1 w - - 0 1',
        solve: { line: ['Rc8+', 'Qxc8', 'Ne7+', 'Kf8', 'Nxc8'], ask: 'Win the queen.', hint: 'Start with a check the queen has to answer.', done: 'The rook sacrifice is called a decoy: it drags the queen to c8, where the knight forks her with the king. You end up a full knight ahead.' } },
      { title: 'How to spot them', text: ['Loose pieces are the raw material. If two enemy pieces are unprotected, or one is unprotected and the king is open to a check, there is probably a fork somewhere.'],
        quiz: { ask: 'Which pair is the best target for a knight fork?', options: ['Two pieces on the same colour of square', 'Two pieces on squares of different colours', 'Two pieces on the same file', 'It makes no difference'], answer: 0, why: 'A knight always attacks squares of a single colour, the opposite of the one it stands on. Pieces on different colours cannot be forked by a knight.' } },
    ],
  },
  {
    id: 'pins', title: 'Pins and skewers', level: 'Tactics', minutes: 7, blurb: 'Lines that freeze pieces, and the famous trap that proves some pins are a bluff.', theme: 'middlegame',
    cover: '6k1/6pp/8/3r4/8/8/5PPP/3B2K1 w - - 0 1',
    steps: [
      { title: 'A pinned piece is half a piece', text: ['When a piece cannot move without exposing something more valuable behind it, it is pinned. If the king is behind it, moving is illegal.'], fen: '6k1/6pp/8/3r4/8/8/5PPP/3B2K1 w - - 0 1',
        solve: { line: ['Bb3'], ask: 'Pin the rook to its king.', hint: 'Find the diagonal that runs through d5 to g8.', done: 'The rook cannot leave the diagonal, and a bishop costs less than a rook. You win material whatever Black does.' } },
      { title: 'Attack what cannot move', text: ['A pin is only the start. The reward comes from piling up on the piece that is stuck, ideally with a pawn.'], fen: '4k3/ppp2ppp/2n5/1B6/3P4/8/PPP2PPP/4K3 w - - 0 1', arrows: [['b5', 'e8']],
        solve: { line: ['d5'], ask: 'Hit the pinned knight.', hint: 'Your cheapest attacker is one step away.', done: 'The knight cannot run, so Black loses a piece for at most a pawn or two.' } },
      { title: 'The skewer', text: ['A skewer is a pin turned round: the more valuable piece stands in front, has to move, and leaves the one behind it.'], fen: '4q3/5ppp/8/4k3/8/8/5PPP/R5K1 w - - 0 1',
        solve: { line: ['Re1+', 'Kd6', 'Rxe8'], ask: 'Win the queen.', hint: 'King and queen are on the same file.', done: 'The king had to step aside and the queen behind it was lost.' } },
      { title: 'Not every pin is real', text: ['Your knight on f3 is pinned to the queen on d1. That is a relative pin: moving the knight is legal, it just looks expensive.', 'This is Légal\'s trap, more than 250 years old.'], fen: 'rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5', arrows: [['g4', 'd1']],
        solve: { line: ['Nxe5', 'Bxd1', 'Bxf7+', 'Ke7', 'Nd5#'], ask: 'Break the pin anyway.', hint: 'Black\'s king has almost no squares. Count your minor pieces near it.', done: 'Three minor pieces give mate while Black holds your queen. If Black declines with ...dxe5, you take on g4 and are a pawn up.' } },
    ],
  },
  {
    id: 'discovered', title: 'Discovered and double check', level: 'Tactics', minutes: 6, blurb: 'Move one piece, attack with another. The most violent idea in chess.', theme: 'sacrifice',
    cover: 'rnb1kb1r/pp3ppp/2p5/4q3/4n3/3Q4/PPPB1PPP/2KR1BNR w kq - 0 9',
    steps: [
      { title: 'A free move', text: ['When a piece steps off a line and uncovers a check from the piece behind it, your opponent must deal with the check. The piece that moved can do whatever it likes.'], fen: '4k3/ppp2ppp/8/q7/8/4B3/PPP2PPP/4R1K1 w - - 0 1', arrows: [['e1', 'e8']],
        solve: { line: ['Bd2+'], ask: 'Uncover a check and attack the queen.', hint: 'The rook on e1 is waiting behind your bishop.', done: 'Black has to answer the check from the rook, and the bishop takes the queen next.' } },
      { title: 'Double check', text: ['If the piece that moves also gives check, both checks must be answered at once. Blocking or capturing deals with only one, so the king has to move, every time.'],
        quiz: { ask: 'You give double check with a bishop that your opponent could capture. What can they do?', options: ['Capture the bishop with any piece', 'Block one of the checks', 'Only move the king', 'Resign'], answer: 2, why: 'Capturing the bishop leaves the other check in place. The king must move, though it may capture something as it goes.' } },
      { title: 'Réti against Tartakower, 1910', text: ['One of the best-known miniatures ever played. Black has just taken a knight on e4 and seems fine.', 'Use a sacrifice to place the king, then a double check to hunt it.'], fen: 'rnb1kb1r/pp3ppp/2p5/4q3/4n3/3Q4/PPPB1PPP/2KR1BNR w kq - 0 9',
        solve: { line: ['Qd8+', 'Kxd8', 'Bg5+', 'Kc7', 'Bd8#'], ask: 'Find the mate in three.', hint: 'Give up the most valuable thing you have, on the same file as your rook.', done: 'After the king takes, Bg5 is check from both rook and bishop. Had the king gone to e8, Rd8 would have been mate instead.' } },
    ],
  },
  {
    id: 'backrank', title: 'The back rank', level: 'Attack', minutes: 4, blurb: 'Why castled kings get mated behind their own pawns, and the one-move cure.', theme: 'backRank',
    cover: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    steps: [
      { title: 'Locked in', text: ['The three pawns that protect a castled king also shut it in. If the rooks leave, one check on the last rank is enough.'], fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', solve: { line: ['Rd8#'], ask: 'Checkmate in one.', hint: 'Go to the last rank.', done: 'The king has no square: its own pawns hold f7, g7 and h7.' } },
      { title: 'Remove the guard', text: ['Usually something is guarding the last rank. Count attackers and defenders of the key square, then see whether you can win the count.'], fen: '3r2k1/5ppp/8/8/8/1q6/3R1PPP/3R2K1 w - - 0 1', arrows: [['d8', 'd2']],
        solve: { line: ['Rxd8#'], ask: 'The queen on b3 looks scary. Ignore her.', hint: 'Which side has more pieces on the d-file?', done: 'You had two rooks on the file against one, and the capture was mate.' } },
      { title: 'Make a window', text: ['The cure costs one move: push a pawn in front of your king so it has an exit. Players call it luft, the German word for air.', 'Do it when nothing urgent is happening, before you need it.'], fen: '3r2k1/pp3ppp/8/8/8/8/PP3PPP/2R3K1 w - - 0 1',
        quiz: { ask: 'It is a quiet position with one pair of rooks. Which move gives your king air while losing nothing?', options: ['Kh1', 'h3', 'Rc8', 'a3'], answer: 1, why: 'h3 opens h2 for the king and also controls g4. Rc8 simply loses the rook, and Kh1 walks further into the corner.' } },
    ],
  },
  {
    id: 'smothered', title: 'The smothered mate', level: 'Attack', minutes: 4, blurb: 'Queen sacrifice, knight mate. Learn the pattern once and you will play it one day.', theme: 'mate',
    cover: '3r3k/6pp/8/6N1/2Q5/8/1q3PPP/6K1 w - - 0 1',
    steps: [
      { title: 'The finish', text: ['Start with the last picture. A king surrounded by its own pieces can be mated by a knight alone, since nobody can block a knight.'], fen: '6rk/6pp/7N/8/8/8/5PPP/6K1 w - - 0 1', solve: { line: ['Nf7#'], ask: 'Checkmate in one.', hint: 'Go where the knight checks h8.', done: 'Rook on g8, pawns on g7 and h7: the king is smothered.' } },
      { title: 'How to get there', text: ['Now the whole pattern, known since the fifteenth century. Check with the knight, give a double check, then make Black\'s own rook block the last exit.'], fen: '3r3k/6pp/8/6N1/2Q5/8/1q3PPP/6K1 w - - 0 1',
        solve: { line: ['Nf7+', 'Kg8', 'Nh6+', 'Kh8', 'Qg8+', 'Rxg8', 'Nf7#'], ask: 'Force mate in four.', hint: 'Knight check, then a double check from h6, then the shock.', done: 'You gave up the queen to put a black rook on g8. Everything else was already there.', wrong: { 'Nxd8+': 'That wins a rook, but there is mate on the board.' } } },
      { title: 'When to look for it', text: ['Three ingredients: a knight that can reach f7, a queen on the a2–g8 diagonal, and an enemy king in the corner.'],
        quiz: { ask: 'After Nh6 double check, why can\'t Black play ...Kf8?', options: ['It is illegal', 'Qf7 is mate', 'It loses the rook', 'They can, and it holds'], answer: 1, why: 'The queen reaches f7 protected by the knight on h6, and the king has no squares left.' } },
    ],
  },
  {
    id: 'greekgift', title: 'The Greek gift', level: 'Attack', minutes: 6, blurb: 'Bxh7+ is the classic attack on a castled king. Know when it works.', theme: 'sacrifice',
    cover: 'rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 8',
    steps: [
      { title: 'The setup', text: ['White\'s pawn on e5 has driven the knight away from f6, so nobody defends h7 except the king. Bishop, knight and queen can all reach the kingside in one move.'], fen: 'rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 8', arrows: [['d3', 'h7'], ['f3', 'g5'], ['d1', 'h5']],
        quiz: { ask: 'What is Black missing that would normally defend here?', options: ['A knight on f6', 'A pawn on e6', 'A rook on f8', 'A bishop on b4'], answer: 0, why: 'A knight on f6 guards h7 and h5. When it is gone, the sacrifice becomes a serious question.' } },
      { title: 'The attack', text: ['Give the bishop, bring the knight with check, then the queen. Speed matters more than material.'], fen: 'rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 8',
        solve: { line: ['Bxh7+', 'Kxh7', 'Ng5+', 'Kg8', 'Qh5'], ask: 'Open up the king.', hint: 'Every move is a check or a mate threat.', done: 'Qh7 mate is coming, and the king\'s escape through f7 is covered. Black has to give back a lot to survive.' } },
      { title: 'Check before you give', text: ['The sacrifice fails when Black can take the knight on g5 for free, when a bishop or knight can cover h7 in time, or when the king can walk out through g6 and live.', 'So calculate ...Kg6 as carefully as ...Kg8. It is the reply strong players try.'],
        quiz: { ask: 'Which black piece placement most often refutes Bxh7+?', options: ['Bishop on e7 that can take on g5', 'Rook on f8', 'Pawn on d5', 'Knight on d7'], answer: 0, why: 'If ...Bxg5 is possible, you usually need an h-pawn or a bishop on c1 to recapture and keep the attack alive.' } },
    ],
  },
  {
    id: 'opposition', title: 'King and pawn: the opposition', level: 'Endgames', minutes: 7, blurb: 'The one endgame every other endgame turns into.', theme: 'endgame',
    cover: '8/8/4k3/8/8/3KP3/8/8 w - - 0 1',
    steps: [
      { title: 'Kings that face each other', text: ['When two kings stand on the same file with one empty square between them, whoever does not have to move holds the opposition. The other king must give way.'], fen: '8/8/4k3/8/8/3KP3/8/8 w - - 0 1',
        solve: { line: ['Ke4'], ask: 'Take the opposition. Only one move wins.', hint: 'Leave exactly one square between the kings.', done: 'Black has to step aside and your king moves forward. King first, pawn second.', wrong: { Kd4: 'Black answers ...Kd6 and takes the opposition. That is a draw.', e4: 'Now ...Ke5 stops the pawn and your king is stuck behind it. King first.' } } },
      { title: 'Defending: go straight back', text: ['You are Black and one pawn down. You have four king moves and only one of them draws.'], side: 'b', fen: '8/4k3/4P3/3K4/8/8/8/8 b - - 0 1',
        solve: { line: ['Ke8', 'Kd6', 'Kd8'], ask: 'Hold the draw.', hint: 'You want to be able to face the king after Kd6.', done: 'After e7+ Ke8, White must stalemate you with Ke6 or drop the pawn.', wrong: { Kd8: 'Now Kd6 takes the opposition, and after ...Ke8 the pawn goes to e7 and queens.', Kf8: 'Now Kd6 Ke8 e7 leaves you without a good move, and the pawn queens.', Kf6: 'Now Kd6 walks in beside the pawn and it cannot be stopped.' } } },
      { title: 'The sixth rank rule', text: ['If your king reaches the sixth rank in front of its own pawn, you win no matter whose move it is. The exception is a rook\'s pawn, where the corner saves the defender.'], fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', solve: { line: ['Kd6', 'Kd8', 'e6'], also: ['Kf6'], ask: 'Escort the pawn home.', hint: 'Step to one side so the pawn can pass.', done: 'After ...Ke8, e7 leaves Black only ...Kf7, and Kd7 finishes the job.' } },
      { title: 'Play it out', text: ['Now do the whole thing against Stockfish at full strength. If you know the idea, it cannot stop you.'], fen: '8/8/4k3/8/8/3KP3/8/8 w - - 0 1', playout: { goal: 'win', ask: 'Win this position.' } },
    ],
  },
  {
    id: 'rooks', title: 'Rook endings: Lucena and Philidor', level: 'Endgames', minutes: 8, blurb: 'Two positions that decide most rook endings: how to win with the pawn, how to draw without it.', theme: 'endgame',
    cover: '6K1/4k1P1/8/8/8/8/7r/5R2 w - - 0 1',
    steps: [
      { title: 'Lucena: build a bridge', text: ['Your king is stuck in front of its own pawn. If it steps out at once, Black checks for ever. You need a shelter, and the rook builds it on the fourth rank.'], fen: '6K1/4k1P1/8/8/8/8/7r/5R2 w - - 0 1',
        solve: { line: ['Rf4', 'Rh1', 'Re4+', 'Kd7', 'Kf7', 'Rf1+', 'Kg6', 'Rg1+', 'Kf6', 'Rf1+', 'Kg5', 'Rg1+', 'Rg4'], ask: 'Win it with the bridge.', hint: 'Rook to the fourth rank, then the king walks towards it.', done: 'The rook blocks the last check on g4 and the pawn queens. That block is the bridge.' } },
      { title: 'Philidor: hold the third rank', text: ['Now you are a pawn down and want to draw. Keep your rook on the rank in front of the enemy king, the sixth from White\'s side, so the king cannot advance.'], side: 'b', fen: '4k3/R7/8/3KP3/8/8/8/1r6 b - - 0 1',
        solve: { line: ['Rb6', 'e6', 'Rb1', 'Kd6', 'Rd1+'], ask: 'Set up the draw, then keep it.', hint: 'Wait on the sixth rank. When the pawn steps there, leave.', done: 'Once the pawn goes to e6 the white king has no shelter, so you check from far behind until White gives up.' } },
      { title: 'Which is which?', text: ['Every rook ending with one extra pawn is a race to reach one of these two pictures.'],
        quiz: { ask: 'You are defending a pawn down. When do you move your rook from the sixth rank to the far end of the board?', options: ['At once', 'As soon as the pawn advances to the sixth rank', 'When you are in check', 'Never'], answer: 1, why: 'Before the pawn moves, the rook stops the king. After it moves, the king has lost its hiding place, so checks from behind work.' } },
      { title: 'Play it out', text: ['Win the Lucena position against Stockfish.'], fen: '6K1/4k1P1/8/8/8/8/7r/5R2 w - - 0 1', playout: { goal: 'win', ask: 'Promote the pawn and win.' } },
    ],
  },
  {
    id: 'iqp', title: 'Playing with the isolated queen\'s pawn', level: 'Strategy', minutes: 6, blurb: 'The most common structural argument in chess: space now, or a weak pawn later.', theme: 'middlegame',
    cover: 'r1bq1rk1/pp2bppp/2n1pn2/8/3P4/P1NB1N2/1P3PPP/R1BQ1RK1 w - - 0 11',
    steps: [
      { title: 'One pawn, two stories', text: ['The white pawn on d4 has no neighbours on the c- or e-file, so no pawn can ever protect it. In an endgame that is a weakness.', 'In a middlegame it gives White the e5 and c5 squares, open lines for both bishops, and more room.'], fen: 'r1bq1rk1/pp2bppp/2n1pn2/8/3P4/P1NB1N2/1P3PPP/R1BQ1RK1 w - - 0 11', arrows: [['d4', 'e5'], ['d4', 'c5']],
        quiz: { ask: 'You have the isolated pawn. What do you want?', options: ['Trade all the minor pieces', 'Keep pieces on and attack', 'Trade queens', 'Move the king to the centre'], answer: 1, why: 'Every trade takes away an attacker and leaves the weakness behind. The side with the pawn plays for activity.' } },
      { title: 'Playing against it', text: ['The defender\'s recipe is old and reliable: blockade the square in front of the pawn, trade minor pieces, then attack the pawn with heavy pieces.'], side: 'b', fen: 'r1bq1rk1/pp2bppp/2n1pn2/8/3P4/P1NB1N2/1P3PPP/R1BQ1RK1 b - - 0 11', arrows: [['f6', 'd5'], ['c6', 'd4']],
        quiz: { ask: 'Which square does Black want a knight on for the rest of the game?', options: ['e4', 'd5', 'b4', 'g4'], answer: 1, why: 'A knight on d5 stops the pawn for good, cannot be chased by a pawn, and looks at c3, e3 and f4.' } },
      { title: 'The break', text: ['The dream move for the side with the pawn is d4-d5. If it works, the weakness disappears and every white piece comes alive.', 'Before pushing, count how many times each side controls d5.'], fen: 'r2q1rk1/pb2bppp/1pn1pn2/8/3P4/P1NQ1N2/BP3PPP/R1BR2K1 w - - 0 15',
        quiz: { ask: 'Which white pieces support d4-d5 here?', options: ['Only the queen', 'The knight on c3, bishop on a2 and rook on d1', 'The knight on f3', 'None of them'], answer: 1, why: 'Knight, bishop and rook all bear on d5 or stand behind the pawn. That is what a well-prepared break looks like.' } },
    ],
  },
];
