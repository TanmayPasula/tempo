// The short read before each lesson, and the check after it.
export type Section = { h: string; p: string[]; fen?: string; side?: 'w' | 'b'; arrows?: [string, string][]; /** Moves to step through on the diagram. */ line?: string[]; cap?: string };
export type Check = { ask: string; options: string[]; answer: number; why: string; fen?: string; side?: 'w' | 'b' };
export type Article = { intro: string; sections: Section[]; remember: string[]; check: [Check, Check, Check] };

export const ARTICLES: Record<string, Article> = {
  rules: {
    intro: 'Most players know how the pieces move. Far fewer are sure about four rules: en passant, castling, promotion and stalemate. Each of them decides real games.',
    sections: [
      { h: 'En passant: the capture in passing', p: ['A pawn may move two squares on its first move. If that carries it past an enemy pawn, the enemy pawn can still capture it, as if it had moved only one square.', 'You have to do it on the very next move. After that the chance is gone.'], fen: 'rnbqkbnr/ppppp1pp/8/4Pp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3', line: ['exf6', 'Nxf6'], cap: 'Black\'s pawn went from f7 to f5. White takes it on f6.' },
      { h: 'Castling: what is checked, and what is not', p: ['The king may not be in check, pass through an attacked square, or land on one. The squares between king and rook must be empty, and neither piece may have moved before.', 'The rook is allowed to be attacked. On the queenside it may even pass over an attacked square.'], fen: 'r3k2r/pppq1ppp/2npbn2/4p3/4P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 8', line: ['O-O-O', 'O-O'], cap: 'Both sides may castle here, on either wing.' },
      { h: 'Stalemate: the draw nobody wants to give', p: ['If a player has no legal move and is not in check, the game is a draw at once. It does not matter how far ahead the other side is.', 'When you are winning by a lot, leave the enemy king a square until you are ready to mate.'], fen: '7k/8/6Q1/8/8/8/8/K7 b - - 0 1', side: 'w', cap: 'Black to move has no legal move and is not in check. Draw.' },
    ],
    remember: ['En passant is now or never.', 'You cannot castle out of check, through check or into check.', 'Up a lot? Check that they still have a legal move.'],
    check: [
      { ask: 'Your rook on h1 is attacked. Everything else is fine. Can you castle kingside?', options: ['Yes', 'No', 'Only if the attacker is a pawn'], answer: 0, why: 'Only the king\'s squares matter. An attacked rook may castle.' },
      { ask: 'When can you capture en passant?', options: ['Any time later in the game', 'Only on the move right after the two-square push', 'Within three moves'], answer: 1, why: 'The right lasts for one move.' },
      { ask: 'Your opponent has only a king, is not in check and cannot move. What is the result?', options: ['You win', 'A draw', 'They lose on time'], answer: 1, why: 'That is stalemate, and it is a draw.' },
    ],
  },
  openings: {
    intro: 'You do not need to memorise openings to play them well. You need to know what the first ten moves are for.',
    sections: [
      { h: 'Job one: take space in the centre', p: ['Pieces in the middle reach more squares. A knight on e5 attacks eight squares, and one in the corner attacks two.', 'Pawns on e4 and d4 make room for your pieces and take room away from theirs.'], fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'], cap: 'Every move here fights for the centre or brings out a piece.' },
      { h: 'Job two: bring everyone out', p: ['Move each knight and bishop once before you move any of them twice. A piece that is still at home does nothing for you.', 'Early queen moves look scary, but the queen gets chased, and every chase is a free move for the other side.'], fen: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', line: ['exd5', 'Qxd5', 'Nc3', 'Qa5'], cap: 'White develops a knight and hits the queen. Black has to move her again.' },
      { h: 'Job three: get your king safe', p: ['Castling puts your king behind a wall and brings a rook into play. Try to do it within the first ten moves.', 'A king stuck in the middle is the reason most short games are short.'], fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', line: ['O-O', 'Nf6'], cap: 'White castles on move four.' },
    ],
    remember: ['Centre, pieces, king: in that order.', 'Do not move the same piece twice without a reason.', 'Castle by move ten.'],
    check: [
      { ask: 'Which first move does the most for you?', options: ['a4', 'e4', 'h3'], answer: 1, why: 'e4 takes the centre and opens lines for the queen and bishop.' },
      { ask: 'Your opponent brings the queen out on move two. What is usually best?', options: ['Bring yours out too', 'Develop pieces that attack her', 'Push pawns at your own king'], answer: 1, why: 'You develop and she has to run. That is free time.' },
      { ask: 'You have two knights and a bishop out. What now?', options: ['Attack with those three', 'Castle', 'Move a knight again'], answer: 1, why: 'Your king is still in the middle. Fix that before anything starts.' },
    ],
  },
  scan: {
    intro: 'Most games below master level are lost to a move someone could have seen. A ten-second scan catches most of them.',
    sections: [
      { h: 'Look at the forcing moves first', p: ['Forcing moves leave few answers. That makes them easy to calculate, and it makes them dangerous.', 'Always use the same order: checks, then captures, then threats.'], fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', arrows: [['h5', 'f7'], ['h5', 'e5']], line: ['Qxf7#'], cap: 'White to move. One of the captures is also checkmate.' },
      { h: 'Do it for the other side too', p: ['Before you play your move, imagine it on the board. Then ask what checks, captures and threats your opponent has.', 'If one of them hurts, pick another move.'], fen: '3r4/5pk1/6pp/n7/8/8/P4PPP/4Q1K1 w - - 0 1', line: ['Qxa5', 'Rd1+', 'Qe1', 'Rxe1#'], cap: 'White takes a free knight and gets mated, because nobody asked what Black could do next.' },
      { h: 'Find the loose pieces', p: ['A piece with no defender is loose. Tactics nearly always start with one.', 'Count them for both sides. It takes a few seconds, and it tells you where to look.'], fen: 'r4rk1/ppp2ppp/8/8/1b2n3/8/PPP2PPP/R2Q1RK1 w - - 0 1', arrows: [['d1', 'd4']], line: ['Qd4'], cap: 'The bishop and the knight are both loose. One queen move hits the two of them.' },
    ],
    remember: ['Checks, captures, threats. Always in that order.', 'Scan for your opponent before you let go of the piece.', 'Loose pieces are where tactics come from.'],
    check: [
      { ask: 'What do you look at first?', options: ['Threats', 'Checks', 'Pawn moves'], answer: 1, why: 'A check leaves the fewest replies, so start there.' },
      { ask: 'When is the best time to scan for your opponent?', options: ['After you have chosen a move, before you play it', 'After you have played it', 'Only when you are worse'], answer: 0, why: 'You need to check the position your move creates.' },
      { ask: 'What is a loose piece?', options: ['A piece in the centre', 'A piece nobody defends', 'A pinned piece'], answer: 1, why: 'Nobody defends it, so any double attack on it wins something.' },
    ],
  },
  forks: {
    intro: 'A fork is one piece attacking two things at once. Your opponent has one move, so one of them goes.',
    sections: [
      { h: 'Why forks win material', p: ['Your opponent can only answer one threat at a time. If one of the targets is the king, they have no choice at all.', 'Any piece can fork. Knights are best at it, because nothing can block them.'], fen: '4k3/8/8/3N3r/8/8/8/4K3 w - - 0 1', line: ['Nf6+', 'Ke7', 'Nxh5'], cap: 'The knight checks the king and hits the rook.' },
      { h: 'Where to find them', p: ['Look for two targets that are loose, or one loose target and an exposed king. Then ask which square attacks both.', 'For a knight, both targets have to be on the same colour of square.'], fen: 'r3k3/8/8/1N6/8/8/8/4K3 w q - 0 1', arrows: [['c7', 'a8'], ['c7', 'e8']], line: ['Nc7+', 'Kd7', 'Nxa8'], cap: 'a8 and e8 are both light squares. From c7 the knight hits the two of them.' },
      { h: 'Forks you have to set up', p: ['Sometimes a target is one square away from the right place. A sacrifice or a check can move it there.', 'Look at every check, even one that seems to throw a piece away.'], fen: '7k/4q1pp/8/6N1/8/8/5PPP/3R2K1 w - - 0 1', line: ['Rd8+', 'Qxd8', 'Nf7+', 'Kg8', 'Nxd8'], cap: 'The rook gives itself up to pull the queen to d8. Then the knight forks her and the king.' },
    ],
    remember: ['Two targets, one move.', 'A fork with check is the strongest kind.', 'Knight forks need two targets on the same colour.'],
    check: [
      { ask: 'Why are knight forks so hard to answer?', options: ['Knights are worth more', 'Nothing can block a knight', 'Knights move twice'], answer: 1, why: 'A knight jumps, so you must capture it or move away.' },
      { ask: 'Which fork is the strongest?', options: ['Two pawns', 'King and queen', 'Two defended knights'], answer: 1, why: 'The king has to move, and then the queen falls.' },
      { ask: 'You see two loose enemy pieces. What do you ask?', options: ['Which square attacks both?', 'Which is prettier?', 'Can I castle?'], answer: 0, why: 'That question finds most forks.' },
    ],
  },
  pins: {
    intro: 'Bishops, rooks and queens attack along lines. When two enemy pieces share a line, one of them is in trouble.',
    sections: [
      { h: 'The pin', p: ['A pinned piece cannot move without exposing something behind it. If that something is the king, moving is not legal at all.', 'So a pinned piece does not really defend anything.'], fen: '4k3/4n3/8/8/8/8/5PPP/R5K1 w - - 0 1', line: ['Re1'], cap: 'The rook comes to e1. The knight cannot move until the king steps off the e-file.' },
      { h: 'Pile up on it', p: ['A pin alone wins nothing. The win comes from attacking the pinned piece again, best of all with a pawn.', 'The piece cannot run, so every new attacker counts.'], fen: '4k3/ppp2ppp/2n5/1B6/3P4/8/PPP2PPP/4K3 w - - 0 1', line: ['d5', 'a6', 'dxc6'], cap: 'The knight on c6 cannot move. A pawn attacks it and takes it.' },
      { h: 'The skewer', p: ['A skewer is a pin the other way round. The bigger piece is in front. It has to move, and you take what was behind it.'], fen: '3q4/8/8/3k4/8/8/8/R3K3 w Q - 0 1', line: ['Rd1+', 'Ke6', 'Rxd8'], cap: 'King in front, queen behind, both on the d-file.' },
    ],
    remember: ['A pinned piece is a bad defender.', 'After you pin, attack it again.', 'Pinned to the king is absolute. Pinned to the queen is only a warning.'],
    check: [
      { ask: 'What is the best way to use a pin?', options: ['Take the piece at once', 'Attack the pinned piece again', 'Leave it'], answer: 1, why: 'It cannot move, so another attacker usually wins it.' },
      { ask: 'Your knight is pinned to your queen. May you move it?', options: ['No, it is illegal', 'Yes, but it may cost the queen', 'Only backwards'], answer: 1, why: 'Only a pin to the king makes the move illegal. Now and then it is even the best move.' },
      { ask: 'In a skewer, which piece is in front?', options: ['The more valuable one', 'The less valuable one', 'It does not matter'], answer: 0, why: 'It has to move, and that opens the way to the one behind.' },
    ],
  },
  discovered: {
    intro: 'Move one piece out of the way and the piece behind it attacks. You get two threats from one move.',
    sections: [
      { h: 'The hidden attacker', p: ['Look for your own piece standing between your rook, bishop or queen and something valuable. When that piece moves, the line opens.', 'If the line opens on the king, the piece that moved gets a free turn.'], fen: '4k3/8/8/2q5/4N3/8/8/4R1K1 w - - 0 1', arrows: [['e1', 'e8']], line: ['Nxc5+', 'Kf7'], cap: 'The knight takes the queen and uncovers a check from the rook. Black has to answer the check first.' },
      { h: 'Double check', p: ['When the piece that moves gives check as well, there are two checks at once. One capture or one block cannot stop both.', 'So the king has to move. That is why double checks often lead to mate.'], fen: '3qkb2/3p1pp1/8/8/4N3/8/8/4R1K1 w - - 0 1', line: ['Nf6#'], cap: 'The pawn could take the knight and the bishop could block the rook, but not both at once. It is mate.' },
      { h: 'Watch your own lines', p: ['It works against you too. If an enemy piece stands between their rook and your king, ask what happens when it moves.', 'Step off the line early, while it is still quiet.'], fen: '4r1k1/5ppp/8/8/4n3/8/3Q1PPP/4K3 w - - 0 1', arrows: [['e8', 'e1']], line: ['Qd3', 'Nc5+', 'Kf1', 'Nxd3'], cap: 'White leaves the king on the e-file and loses the queen.' },
    ],
    remember: ['Your own piece in the way can be an asset.', 'In a double check the king must move.', 'Do not leave your king facing a hidden rook.'],
    check: [
      { ask: 'What can stop a double check?', options: ['Blocking', 'Capturing one checker', 'Only a king move'], answer: 2, why: 'Anything else leaves one of the checks standing.' },
      { ask: 'In a discovered check, what may the moving piece do?', options: ['Almost anything it likes', 'Only give check too', 'Only capture'], answer: 0, why: 'The other side has to deal with the check first.' },
      { ask: 'Your bishop stands between your rook and the enemy king. What should you look for?', options: ['A trade of rooks', 'A bishop move with a second threat', 'A pawn push'], answer: 1, why: 'That is a discovered check waiting to happen.' },
    ],
  },
  backrank: {
    intro: 'After castling, three pawns guard your king. The same three pawns can trap it.',
    sections: [
      { h: 'How it happens', p: ['The king sits on the first rank with its own pawns in front. If a rook or queen gives check along that rank, there is no way out.', 'It works even when the other side is far ahead.'], fen: '6k1/5ppp/8/8/8/8/1q3PPP/3R2K1 w - - 0 1', line: ['Rd8#'], cap: 'Black is ahead by a queen for a rook, and it is mate.' },
      { h: 'Count the guards', p: ['Usually a rook or queen is guarding the last rank. Count how many pieces can get there, and how many guard it.', 'If you have more, start trading on that square.'], fen: '2r3k1/5ppp/8/8/8/8/2Q2PPP/2R3K1 w - - 0 1', line: ['Qxc8#'], cap: 'Queen and rook against one rook. The queen takes, and nothing can take back.' },
      { h: 'Make a window', p: ['One quiet pawn move, h3 or h6, gives the king a square. It costs one move and can save a whole game.', 'The best time is when nothing is happening.'], fen: '3r2k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', line: ['Rxd8#'], cap: 'Black had time for ...h6 earlier and did not play it.' },
    ],
    remember: ['No heavy piece at home? Check your back rank.', 'Count attackers and guards of the last rank.', 'h3 or h6 is cheap insurance.'],
    check: [
      { ask: 'What makes a back-rank mate possible?', options: ['The king\'s own pawns block it in', 'The king is in the centre', 'The queens are off'], answer: 0, why: 'The pawns that guard the king also take away its exits.' },
      { ask: 'When should you play h3?', options: ['After the mate threat', 'In a quiet moment', 'Never'], answer: 1, why: 'Once the threat is there it is often too late.' },
      { ask: 'Your last rook is about to leave the first rank. What do you check?', options: ['Whether they have a check on it', 'Whether the rook looks good', 'Your clock'], answer: 0, why: 'With the rook gone, the rank may have no guard.' },
    ],
  },
  smothered: {
    intro: 'A knight can mate a king that is hemmed in by its own pieces. It looks like magic and follows a fixed recipe.',
    sections: [
      { h: 'The final picture', p: ['The king is in the corner. Its own rook and pawns fill every square around it. A knight gives check, and nothing can block a knight.'], fen: '6rk/6pp/7N/8/8/8/8/6K1 w - - 0 1', line: ['Nf7#'], cap: 'The king has no free square at all.' },
      { h: 'The recipe', p: ['Bring the queen to the long diagonal with check. Bring the knight to f7. Give a double check from h6.', 'Then give up the queen on g8, so that the rook has to take and fills the last square.'], fen: 'r4r1k/6pp/7N/8/2Q5/8/6PP/6K1 w - - 0 1', line: ['Qg8+', 'Rxg8', 'Nf7#'], cap: 'The queen forces the rook to shut its own king in.' },
      { h: 'Stopping it', p: ['If a knight and queen are heading for f7, get out early. Move the king off the corner, or trade the knight.', 'Taking the knight on f7 with the rook is often the way out.'], fen: 'r4r1k/6pp/8/6N1/2Q5/8/6PP/6K1 w - - 0 1', line: ['Nf7+', 'Rxf7', 'Qxf7'], cap: 'Black gives up the rook for the knight and is not mated.' },
    ],
    remember: ['Queen on the diagonal, knight to f7, double check, queen to g8.', 'It needs an enemy king in the corner.', 'If you are the defender, take the knight.'],
    check: [
      { ask: 'Why does the queen go to g8?', options: ['To win the rook', 'To make the rook block its own king', 'To give stalemate'], answer: 1, why: 'The rook has to take, and then g8 is no longer an escape square.' },
      { ask: 'Which piece gives the mate?', options: ['Queen', 'Rook', 'Knight'], answer: 2, why: 'Only a knight can give a check that nothing can block.' },
      { ask: 'Your king is in the corner and a knight lands on f7 with check. What do you look at first?', options: ['Taking the knight', 'Moving a pawn', 'Resigning'], answer: 0, why: 'Giving up a rook for a knight costs far less than the king.' },
    ],
  },
  greekgift: {
    intro: 'Bishop takes h7, check. It is the oldest attack on a castled king, and it still works when three things are true.',
    sections: [
      { h: 'The three things you need', p: ['A bishop that can take on h7. A knight that can reach g5. A queen that can reach h5 or another square near the king.', 'It also helps when no black knight is on f6, because that knight guards h7.'], fen: 'rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 8', arrows: [['d3', 'h7'], ['f3', 'g5'], ['d1', 'h5']], cap: 'Bishop, knight and queen are all ready.' },
      { h: 'The main line', p: ['Take, check with the knight, bring the queen. The king goes back to g8 and the queen lands on h5, with mate next on h7.'], fen: 'rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 8', line: ['Bxh7+', 'Kxh7', 'Ng5+', 'Kg8', 'Qh5', 'Re8', 'Qxf7+', 'Kh8', 'Qh5+', 'Kg8', 'Qh7+', 'Kf8', 'Qh8+', 'Ke7', 'Qxg7#'], cap: 'Black can only avoid this by giving the queen for the knight on g5, and that loses too.' },
      { h: 'The reply to respect', p: ['Strong players do not go back to g8. They step out to g6. The attack goes on, but you need to have looked at it.', 'If you cannot see a good answer to that move, do not start.'], fen: 'rnbq1r2/pppn1ppk/4p3/3pP1N1/1b1P4/2N5/PPP2PPP/R1BQK2R b KQ - 1 9', side: 'w', arrows: [['h7', 'g8'], ['h7', 'g6'], ['h7', 'h6'], ['h7', 'h8']], cap: 'The king can go to g8, h8, h6 or g6. You need a plan for each.' },
    ],
    remember: ['Bishop, knight and queen must all be able to join in.', 'No knight on f6 is the green light.', 'Calculate the king going to g6 before you give the bishop.'],
    check: [
      { ask: 'Which black piece usually stops this sacrifice?', options: ['A knight on f6', 'A rook on a8', 'A pawn on a7'], answer: 0, why: 'It guards h7, and it covers h5 too.' },
      { ask: 'After Bxh7+ Kxh7, what comes next?', options: ['Qh5+ first', 'Ng5+', 'Castling'], answer: 1, why: 'The knight check brings an attacker and clears the way for the queen.' },
      { ask: 'Which king move needs the most care?', options: ['Kg8', 'Kh8', 'Kg6'], answer: 2, why: 'The king comes out to fight, and you have to know how to go on.' },
    ],
  },
  opposition: {
    intro: 'King and one pawn against king. It looks tiny, and every other endgame can turn into it.',
    sections: [
      { h: 'The opposition', p: ['Put the kings on the same file with one square between them. Whoever has to move must give way. The other side has the opposition.', 'It is one of the few times in chess when you would rather not move.'], fen: '8/8/4k3/8/4K3/8/4P3/8 b - - 0 1', side: 'w', line: ['Kd6', 'Kf5'], cap: 'Black has to move, so White gets through on the other side.' },
      { h: 'King first, pawn second', p: ['Most won pawn endings are spoiled by pushing the pawn too early. Lead with the king. Bring it in front of the pawn.', 'If your king reaches the sixth rank ahead of the pawn, you win whoever has the move.'], fen: '4k3/8/4K3/4P3/8/8/8/8 b - - 0 1', side: 'w', line: ['Kd8', 'Kf7', 'Kd7', 'e6+', 'Kd8', 'e7+'], cap: 'The white king escorts the pawn past.' },
      { h: 'How to hold the draw', p: ['As the defender, stay in front of the pawn. When you must step back, step straight back.', 'Then you can take the opposition when the white king comes up.'], fen: '4k3/8/4P3/3K4/8/8/8/8 w - - 0 1', side: 'b', line: ['Kd6', 'Kd8', 'e7+', 'Ke8', 'Ke6'], cap: 'Stalemate. The defender held.' },
    ],
    remember: ['One square between the kings, and it is their move.', 'King first, pawn second.', 'Defending? Go straight back.'],
    check: [
      { ask: 'The kings stand on e4 and e6. Who has the opposition?', options: ['The side to move', 'The side that does not have to move', 'Nobody'], answer: 1, why: 'The side to move has to step aside.' },
      { ask: 'You have a king and one extra pawn. What leads?', options: ['The king', 'The pawn'], answer: 0, why: 'The king clears the way, and the pawn follows.' },
      { ask: 'Which pawn is hardest to win with?', options: ['The e-pawn', 'The a-pawn', 'The c-pawn'], answer: 1, why: 'With a rook\'s pawn the defender can hide in the corner.' },
    ],
  },
  rooks: {
    intro: 'Rook endings come up more than any other kind. Two pictures tell you whether you are winning.',
    sections: [
      { h: 'Lucena: the winning picture', p: ['Your pawn is one step from queening and your king is in front of it. The enemy king is cut off. You only need a way out of the checks.', 'Put your rook on the fourth rank. It will block the last check. That block is called the bridge.'], fen: '6K1/4k1P1/8/8/8/8/7r/5R2 w - - 0 1', line: ['Rf4', 'Rh1', 'Re4+', 'Kd7', 'Kf7', 'Rf1+', 'Kg6', 'Rg1+', 'Kf6', 'Rf1+', 'Kg5', 'Rg1+', 'Rg4'], cap: 'Step through it slowly. Watch what the rook on the fourth rank does at the end.' },
      { h: 'Philidor: the drawing picture', p: ['You are a pawn down. Keep your king in front of the pawn and your rook on the third rank from your side.', 'That stops their king from coming up. When the pawn moves there instead, go to the far end and give checks from behind.'], fen: '4k3/R7/7r/3KP3/8/8/8/8 w - - 0 1', side: 'b', line: ['e6', 'Rh1', 'Kd6', 'Rd1+', 'Ke5', 'Re1+'], cap: 'With the pawn on e6, the white king has nowhere to hide from the checks.' },
      { h: 'Where rooks belong', p: ['Put your rook behind a passed pawn, yours or theirs. As your pawn moves up, your rook gets more room. As theirs moves up, their rook gets less.', 'Keep your rook active. A rook that only defends usually loses slowly.'], fen: '8/5pk1/r5p1/8/P7/8/5PPK/R7 w - - 0 1', line: ['a5', 'Kf6', 'Kg3', 'Ke5', 'Ra4'], cap: 'The white rook gains room. The black rook is stuck in front of the pawn.' },
    ],
    remember: ['Winning: king in front, bridge on the fourth rank.', 'Drawing: rook on the third rank, then checks from behind.', 'Rooks belong behind passed pawns.'],
    check: [
      { ask: 'What is the bridge for?', options: ['To block the last check', 'To trade the kings', 'To win a pawn'], answer: 0, why: 'The rook steps in front of your king and the checks are over.' },
      { ask: 'In the Philidor position, when do you leave the third rank?', options: ['Right away', 'When the pawn gets there', 'Never'], answer: 1, why: 'Once the pawn is there, their king has no shelter from checks.' },
      { ask: 'Where should your rook stand?', options: ['In front of your passed pawn', 'Behind your passed pawn', 'Next to your king'], answer: 1, why: 'Behind it, the rook gains room with every pawn move.' },
    ],
  },
  clock: {
    intro: 'Losing on time in a good position hurts more than any blunder. It is also one of the easiest things to fix.',
    sections: [
      { h: 'Spend your time where it matters', p: ['Not every move needs the same thought. When you know the opening, play it. When there is only one sensible recapture, play it.', 'Save your long thinks for moves that cannot be taken back: pawn breaks, trades and sacrifices.'], fen: 'r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4', line: ['Bxc6', 'dxc6'], cap: 'After White takes, Black has one normal reply. That is a two-second move.' },
      { h: 'Aim for half your clock at move 20', p: ['Take your starting time and halve it. That is what you want left at move 20. In a ten-minute game that means five minutes.', 'If you are below that, speed up on the easy moves and not on the hard ones.'] },
      { h: 'Under thirty seconds: play safe, not best', p: ['When time is short, look for moves that cannot go wrong. Keep your pieces defended. Trade when you are ahead.', 'Checks and simple threats make your opponent think while you do not have to.'], fen: '6k1/5pp1/7p/2r5/Q7/8/5PPP/6K1 w - - 0 1', line: ['h3', 'Rc1+', 'Kh2'], cap: 'White is winning, but the back rank is weak. One safe move ends the trouble, and the rest is easy.' },
      { h: 'Use their time', p: ['While your opponent thinks, look at the plan: which of your pieces is worst, and where should it go? Leave the exact lines for your own turn.', 'If you know what they are likely to play, have your answer ready.'] },
    ],
    remember: ['Easy moves fast, hard moves slow.', 'Half your clock left at move 20.', 'Under thirty seconds, safe beats best.'],
    check: [
      { ask: 'You are playing 10 minutes a side. How much should you have at move 20?', options: ['About 2 minutes', 'About 5 minutes', 'About 9 minutes'], answer: 1, why: 'Half of your starting time is a good target.' },
      { ask: 'You are ahead by a rook with 20 seconds left. What do you look for?', options: ['The fastest mate', 'Safe moves and trades', 'A sacrifice'], answer: 1, why: 'You are already winning. Do not give them a chance.' },
      { ask: 'Your opponent is thinking. What do you do?', options: ['Rest', 'Plan where your worst piece should go', 'Stare at the clock'], answer: 1, why: 'Their time is free thinking time for you.' },
    ],
  },
  iqp: {
    intro: 'Some pawns are strong and weak at the same time. The isolated queen\'s pawn is the most famous one.',
    sections: [
      { h: 'What it is', p: ['A pawn on d4 with no pawns on the c-file or e-file. No pawn can ever defend it.', 'In return you get open lines and a grip on e5 and c5.'], fen: 'r1bq1rk1/pp2bppp/2n1pn2/8/3P4/P1NB1N2/1P3PPP/R1BQ1RK1 w - - 0 11', arrows: [['d4', 'e5'], ['d4', 'c5']], cap: 'White\'s d-pawn stands alone.' },
      { h: 'If the pawn is yours', p: ['Keep pieces on the board and play for an attack. Put a knight on e5, the bishop and queen on the b1 to h7 diagonal, and a rook on e1.', 'The push d5 at the right moment opens everything.'], fen: 'r2q1rk1/pb2bppp/1pn1pn2/8/3P4/P1NQ1N2/BP3PPP/R1BR2K1 w - - 0 15', line: ['d5', 'exd5', 'Nxd5'], cap: 'The weak pawn is gone, and the white pieces all point at the king.' },
      { h: 'If the pawn is theirs', p: ['Put a knight on the square in front of it. Trade the minor pieces. In the endgame the pawn needs a babysitter, and you win it.', 'Every trade helps you.'], fen: 'r1bq1rk1/pp2bppp/2n1pn2/8/3P4/P1NB1N2/1P3PPP/R1BQ1RK1 b - - 0 11', side: 'b', arrows: [['f6', 'd5']], line: ['Nd5', 'Nxd5', 'Qxd5'], cap: 'One pair of knights is off and Black still holds d5.' },
    ],
    remember: ['Your isolated pawn: attack, and do not trade.', 'Their isolated pawn: block it, then trade.', 'The square in front of the pawn is the key square.'],
    check: [
      { ask: 'You have the isolated pawn. What do you avoid?', options: ['Trading pieces', 'Attacking', 'Open files'], answer: 0, why: 'With fewer pieces, the pawn is only a weakness.' },
      { ask: 'Where does the other side want a knight?', options: ['Right in front of the pawn', 'In the corner', 'Next to the king'], answer: 0, why: 'It blocks the pawn, and no pawn can chase it away.' },
      { ask: 'What does the push d5 do for White?', options: ['Loses a pawn for nothing', 'Swaps off the weakness and opens lines', 'Closes the centre'], answer: 1, why: 'When it works, all the white pieces wake up.' },
    ],
  },
};
