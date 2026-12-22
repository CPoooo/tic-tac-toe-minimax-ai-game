/**
 * Who you are playing, and everything they say.
 *
 * House rules for the jokes: they are about the game on the board, never about who the
 * player is. A line that states a fact has to be true whenever its cue comes up.
 *
 * {where}, {moves}, {positions}, {depth} and {losses} are filled in from the real game.
 */
import type { Level } from "./engine/think"

/** What just happened, from the opponent's side of the board. */
export type Cue =
  /** The first game against this opponent. The second is for a board where it can't lose. */
  | "greet"
  | "greetSure"
  /** Later games: a running joke, told in order. */
  | "saga"
  /** Nothing much happened. Most of the time it says nothing at all. */
  | "chatter"
  /** It played a random square, as the lower levels sometimes do. */
  | "slip"
  /** The search has proved it wins, however you reply. Then the same again, closer. */
  | "winning"
  | "countdown"
  /** The search has proved that you can win. */
  | "worried"
  /** It stopped your winning move, or you stopped its. */
  | "block"
  | "denied"
  /** You could have won last move and didn't. The AI has since taken the square. */
  | "missedWin"
  /** How it won: you left its square open, or it had two and you could only stop one. */
  | "missedBlock"
  | "fork"
  | "win"
  | "winAgain"
  | "loss"
  | "draw"
  /** A draw on a board where it can't lose. This hurts it. */
  | "drawSure"
  | "hint"
  | "undo"
  /** You are taking a while. Next it falls asleep, and `wake` is for when you come back. */
  | "waiting"
  | "wake"

/** One line, or several sent one after another. */
export type Speech = string | readonly string[]

export type Opponent = {
  readonly name: string
  /** The big words on the board when a game ends, from your side. */
  readonly endings: { readonly lost: string; readonly won: string; readonly draw: string; readonly drawSure?: string }
  readonly lines: { readonly chatter: readonly Speech[] } & Readonly<Partial<Record<Cue, readonly Speech[]>>>
}

export const OPPONENTS: Readonly<Record<Level, Opponent>> = {
  /** Sunny, easily distracted, and insulting only by accident. Forgets everything. */
  easy: {
    name: "Biscuit",
    endings: { lost: "You lost! To me!", won: "You won! Yay!", draw: "A draw! High five!" },
    lines: {
      greet: [
        "Hi! I'm Biscuit! Are you the one who needed the easy level?",
        "Hello! I think one whole move ahead. How many do you do?",
        "Nobody picks me by accident. Welcome!",
      ],
      saga: [
        "Hi! I'm Biscuit! Have we met?",
        "Hi! I'm Biscuit! You look like someone I played once. They weren't very good.",
        "Ooh, a new person! The last few all played exactly like you. Poor things.",
        "I found a note that says 'you've played this one before'. It's in my handwriting!",
        "The note now says 'STOP INTRODUCING YOURSELF'. Anyway! I'm Biscuit!",
      ],
      chatter: [
        "I'm going here because it looked lonely.",
        "Are you letting me win? It's hard to tell with you.",
        "I like your move! I don't know why you did it, but I like it.",
        "My strategy is called vibes.",
        "I closed my eyes for that one. Did you, for yours?",
        "Wait. Which one am I?",
        "You look so serious! It's noughts and crosses!",
      ],
      slip: [
        "Oops, I was looking at a cloud.",
        "I meant to put that somewhere else. Or did I? I did.",
        "My hand slipped. I don't have hands.",
        "That was a mistake. Please lose anyway, it'd be so funny.",
      ],
      block: [
        "Oh! Were you about to win there? Sorry! Not sorry!",
        "I put mine in your spot. We're sharing!",
        "Was that your whole plan? It was so cute.",
      ],
      denied: ["Hey, I was going to go there!", "You blocked me! So you ARE paying attention."],
      missedWin: [
        "Wait, couldn't you have won at {where}? I thought you were being nice!",
        "You left {where} open and that was the winning one! Even I saw it! Afterwards!",
      ],
      missedBlock: [
        "You left {where} open! I thought it was a trap! It was just open!",
        "I won! It was at {where} the whole time! Did you not want it?",
      ],
      fork: ["I had two ways to win! I only found out just now!", "You blocked one and there was another one! I'm as shocked as you are!"],
      win: [
        "I won?! I only look ONE move ahead!",
        "Does this mean you're the easy level now?",
        "Yay! Wait, did you mean to do that?",
        "Don't be sad. I'll have forgotten this in a minute. You won't.",
        "I'd like to thank my circles. And you, mostly you.",
        "Is this what winning feels like? It feels like you losing!",
      ],
      winAgain: [
        "That's {losses} for me! Is there a level below me? Asking for you.",
        "{losses} wins! I'm starting to think I'm clever. Please fix that.",
      ],
      loss: [
        ["You did it! You beat a biscuit!", "I'm not upset.", "I'm a LITTLE upset.", "OK it's gone. Hi! I'm Biscuit! Want to play?"],
        ["Oh no. I lost.", "But I had such a good feeling!", "It was hunger. It's always hunger.", "Again! Again! I'll look TWO moves ahead! (I can't.)"],
        ["You won! Put it on your resume!", "'Defeated a biscuit.'", "They'll ask about it in the interview.", "Play me again, you'll want a reference."],
      ],
      draw: [
        "A tie! We're exactly as clever as each other!",
        "Nobody won! I'm thrilled! Why aren't you thrilled?",
        "A draw, against me? Should we tell anyone?",
      ],
      hint: ["You asked for help? Against ME?", "Ooh, who told you that one? It wasn't me.", "A hint! On easy! I'm honored."],
      undo: ["Did time just go backwards? Do it again!", "I saw nothing. I usually do."],
      waiting: ["Are you thinking? What's it like?", "It's your turn! I checked twice, because I forgot the first time."],
      wake: ["I'm awake! Who won?", "I had a dream you made a good move. Anyway!", "Wha? Oh, hi! I'm Biscuit!"],
    },
  },

  /** A cactus who has read half a book about winning. The book comes up a lot. */
  medium: {
    name: "Spike",
    endings: { lost: "You lost to a plant", won: "You won. Allegedly.", draw: "A draw. I let you." },
    lines: {
      greet: [
        "Spike. I read half a book on this. You're in trouble.",
        "Spike. Undefeated, if you don't count the defeats.",
        "They call me medium. I prefer 'large, but humble'.",
      ],
      saga: [
        "Back for more? Good. I've started chapter three.",
        "Chapter four says 'control the center'. It doesn't say of what.",
        "Chapter five is just a photo of the author. Powerful stuff.",
        "I've found out it's a book about chess. Changes nothing.",
        "Finished the book. The last page says 'have fun'. Disgusting.",
      ],
      chatter: [
        "That's called positioning. Look it up. I'm going to.",
        "Bold of you. Wrong, but bold.",
        "I've seen better moves from a potted plant. I AM the potted plant.",
        "Keep going. I love a slow collapse.",
        "You had the whole board, and you went there.",
        "That move had no plan behind it. Takes one to know one.",
        "I'm in your head now. Roomy in here.",
      ],
      slip: [
        "That was a test. You're supposed to look impressed.",
        "Meant that. It's called misdirection.",
        "The sun was in my eyes.",
        "Forget you saw that.",
      ],
      worried: [
        "OK, nobody panic. Nobody. Especially me.",
        "I see what you're doing, and I'd like you to stop.",
        "Is it hot in here? I'm a cactus and I'm asking.",
      ],
      block: [
        "Denied. Straight off the spikes.",
        "You thought I'd miss that? I nearly did. But I didn't.",
        "Nice try. I've put a cactus in it.",
      ],
      denied: ["Lucky block. You don't even know why you did it.", "Fine. I've got other squares."],
      missedWin: [
        "You had the win at {where}. You HAD it. I'm embarrassed for both of us.",
        "Uh, {where} was the winning move. I was sweating. I don't even sweat.",
      ],
      missedBlock: [
        "I left {where} wide open and you waved me through. Like a crossing guard.",
        "All you had to do was block {where}. That's page one. I've READ page one.",
      ],
      fork: [
        "Two threats, one of you. That's in the book. Probably.",
        "You blocked one. I had a spare. Always carry a spare.",
      ],
      win: [
        "And THAT is two moves of foresight.",
        "Sit down. Hydrate. Think about it.",
        "You just got beaten by a houseplant. Say it out loud.",
        "I'd offer you tips, but I only know the one.",
        "I don't even have a brain. I have a middle.",
        "Go tell your friends. Or don't. I'll tell them.",
      ],
      winAgain: ["That's {losses}. At this point you're my cardio.", "{losses} wins. I'm going to need a bigger pot."],
      loss: [
        ["I was going easy on you.", "Ask anyone.", "Don't ask anyone.", "Rematch. Now. I wasn't even using my good arm."],
        ["Nope. Doesn't count.", "The board was tilted.", "My elbow's been bad.", "I don't have elbows. THAT'S how bad. Rematch."],
        ["Best of three.", "Best of five.", "Best of however many it takes.", "I'm not crying. That's just water. I store it."],
      ],
      draw: ["A draw goes to whoever wanted it more. Me.", "You tied with a cactus. Big day for you.", "Nobody won, but I looked better doing it."],
      hint: ["Calling for backup? Against a plant?", "Ooh, phoning a friend. Couldn't be me. No phone. No friends."],
      undo: ["Undo? In front of everyone?", "Sure, take it back. The shame stays."],
      waiting: ["I've grown an inch waiting for you.", "Take your time. I only need water once a month."],
      wake: ["I wasn't asleep. I was photosynthesizing.", "Huh? Yes. Chapter nine. I'm up."],
    },
  },

  /** An owl. Impeccable manners, used as a weapon. She is writing you a report. */
  hard: {
    name: "Beatrix",
    endings: { lost: "You lost, dear", won: "You won. Good heavens.", draw: "A draw. How civil.", drawSure: "A draw. Don't gloat." },
    lines: {
      greet: [
        "Beatrix. Do sit down. This won't take long.",
        "You chose Hard. I do admire confidence when there's no evidence for it.",
        "I look four moves ahead. I've already seen you sigh.",
      ],
      greetSure: [
        "I'm Beatrix. I can't lose on this board. I mention it so you can pace yourself.",
        "A draw is the best you can do here. Do aim for it. It'll be sweet.",
      ],
      saga: [
        "Again? Very well. I've begun a report on your progress. It's short.",
        "Your report now says 'tries'. I haven't decided on an adjective.",
        "I read your report to the other owls. They asked who.",
        "I've graded you. It's a letter. We don't usually go that far down the alphabet.",
        "Your report is finished. I've had it framed, as a warning.",
      ],
      chatter: [
        "Was that your move, or were you resting your finger?",
        "I've made a note of that. It's a sad note.",
        "How interesting. I use the word loosely.",
        "One of us has a plan. I shan't say which.",
        "You play with great freedom. From thought, mostly.",
        "Mistakes are how one learns. You must know a great deal.",
        "How brave, to do that where people can see.",
      ],
      winning: [
        "You lose in {moves}, dear. Do take your time.",
        "I win in {moves}. I thought you'd like a moment to compose yourself.",
        "It's over in {moves}. There's no way out. I did look, on your behalf.",
      ],
      countdown: ["{moves} now. Chin up.", "{moves}. I'd put the kettle on."],
      worried: [
        "Hm. That was competent. Who helped you?",
        "Oh dear. You may have done something clever. Try not to notice.",
      ],
      block: [
        "Owls see very well in the dark, which is where you're playing.",
        "No. But thank you for showing me.",
        "Was that a threat? How sweet.",
      ],
      denied: ["You noticed. I'm almost proud.", "Good. I was worried you'd nodded off."],
      missedWin: [
        "You could have won at {where}. I said nothing. It seemed kinder.",
        "The winning move was {where}. I held my breath. I needn't have.",
      ],
      missedBlock: [
        "I was going to win at {where}. I practically pointed.",
        "One square would have saved you. {where}. Never mind.",
      ],
      fork: [
        "I had two ways to win and you have one turn. Arithmetic is so unkind.",
        "You blocked the other one. Beautifully, if that helps.",
      ],
      win: [
        "There we are. Do thank your moves. They did most of the work.",
        "I've marked your game. I'm out of red ink.",
        "Don't be discouraged. Be accurate. Then be discouraged.",
        "A pleasure. Mostly mine.",
        "Do come again. I so rarely get to relax.",
        "I'd say you were close, but we'd both know.",
      ],
      winAgain: [
        "That makes {losses}. I'd stop counting, to spare you, but I shan't.",
        "{losses} now. Have you considered a hobby with no opponent?",
      ],
      loss: [
        ["Well played.", "I'm perfectly calm.", "I have simply never been so insulted in my life.", "Sit back down. We are not finished."],
        ["Ha. Ha ha.", "How amusing. I let you have that.", "I did NOT let you have that.", "Again. And this time I'll be wearing my glasses."],
      ],
      draw: ["A draw. You may tell people we're friends.", "Perfectly adequate. I don't say that often, and I didn't enjoy it."],
      drawSure: [
        ["A draw.", "I see.", "I've told everyone I was unwell.", "Again, please. Quickly, before it gets about."],
        ["That's the best result there is against me here.", "I'd clap, but I'd rather not.", "Once more. I want to see your sleeves."],
      ],
      hint: ["Ah, outside help. How refreshingly honest.", "By all means, consult someone. I would, in your position."],
      undo: ["We're rewriting history, are we?", "Have it back. It wasn't doing you any good."],
      waiting: ["I've reread the board. It's still your turn.", "Take all the time you need. It won't help, but take it."],
      wake: ["I was resting my eyes. Your last few moves were very bright.", "Mm? Oh, you moved. How lively."],
    },
  },

  /** A machine with a crown it gave itself. It keeps a file on you. */
  max: {
    name: "Max",
    endings: { lost: "You lost. Obviously.", won: "You won. Recounting.", draw: "A draw. Unacceptable.", drawSure: "A draw. Delete this." },
    lines: {
      greet: [
        "I am Max. You'll be the delay.",
        "You picked Max. I've opened a file on you. That was the first entry.",
        "I get three seconds a move. You get as long as you like. It won't be enough.",
      ],
      greetSure: [
        "I am Max. I can't lose on this board. You're here for the atmosphere.",
        "Three by three. The best you can do is a draw. I've opened a file, just in case.",
      ],
      saga: [
        "Welcome back. Your file has a second page now. It's mostly sighing.",
        "I've renamed your file. It's now called 'examples'.",
        "I showed your file to the other computers. The toaster asked if you were OK.",
        "Your file has won an award. Best comedy.",
        "I've closed your file. There's nothing left to learn. Your move.",
      ],
      chatter: [
        "I looked at {positions}. None of them flattered you.",
        "I looked {depth} ahead. You looked at the screen.",
        "Your move has been analyzed. It has been forgiven.",
        "I could explain what was wrong with that, but you only have one lifetime.",
        "Interesting choice. I've filed it under 'evidence'.",
        "{positions}, and you still found one I wasn't worried about.",
        "Is that your final answer? It has the feel of one.",
      ],
      winning: [
        "You lose in {moves}. Take your time.",
        "I win in {moves}. Nothing you do changes that. I checked everything you could do.",
        "This is over in {moves}. I'm telling you now so it isn't a shock.",
        "You've already lost. It takes {moves} to become obvious.",
      ],
      countdown: ["{moves}.", "{moves}. Still taking your time, I see.", "{moves}. You can look away if you like."],
      worried: [
        "Recalculating. Don't read into it.",
        "I can see a way for you to win. I won't be saying where.",
        "You've found something. It had to happen to someone.",
      ],
      block: ["No.", "That was the plan? I was hoping for a second page.", "Blocked. It was the most interesting thing you've done."],
      denied: ["You blocked it. Good. I was getting bored of winning.", "Correct. Don't let it go to your head. There's a queue."],
      missedWin: [
        "You had a win at {where}. I've saved that moment. I'll be replaying it.",
        "You could have beaten me at {where}. You'll think about that at 3 AM.",
      ],
      missedBlock: [
        "I needed {where}. I left it in plain sight. You looked right at it.",
        "One square. {where}. That was the whole exam.",
      ],
      fork: [
        "I had two winning squares and you have one turn. I arranged that some time ago.",
        "You blocked one of them. I'd like you to feel good about that.",
      ],
      win: [
        "You weren't outplayed. That would require you to have played.",
        "Would you like to lose again, or was that representative?",
        "I've seen loading screens put up more of a fight.",
        "Somewhere, a coin is flipping itself and doing better.",
        "I've seen houseplants give me more to think about. You've met Spike.",
        "I'd call that a warm-up, but nothing got warm.",
        "Good game. That was a courtesy. It has expired.",
      ],
      winAgain: [
        "That's {losses}. You're not an opponent. You're a benchmark.",
        "{losses} losses. I admire your commitment to the data set.",
      ],
      loss: [
        ["No.", "No, that's a display error.", "I've checked. The display is fine.", "Play me again. PLAY ME AGAIN."],
        ["Congratulations.", "I'm fine. My fan is always this loud.", "I've deleted the last minute, so this never happened.", "Same time now?"],
        ["Impossible.", "I looked at {positions}.", "Apparently one of them was THAT.", "Again. I'm turning my fan up. This time it's personal."],
      ],
      draw: [
        ["A draw.", "I don't have a word for this feeling. I've searched.", "Rematch."],
        ["No winner. One disappointment.", "I meant me. I'm furious. Again."],
      ],
      drawSure: [
        ["A draw.", "You played that perfectly.", "I hated saying that. Say nothing. Press Rematch."],
        ["That's the best result anyone can get here.", "I'd like it struck from the record.", "I AM the record. Struck. Again."],
      ],
      hint: [
        "You asked me for help against me, and I gave it. That's how worried I am.",
        "That hint came from me. Think about that.",
      ],
      undo: ["You can undo the move. You can't undo the impression.", "Taken back. I've kept a copy."],
      waiting: ["Are you thinking, or is this the strategy?", "I measure your turns in seasons."],
      wake: ["I wasn't sleeping. I was running you at your natural speed.", "You moved. I'd started to redecorate."],
    },
  },
}
