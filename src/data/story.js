// story.js — original dialogue & cutscene text. All writing is original to KEYSOUL.
// Each entry is an array of lines: { who, text }. "who" is null for narration.

export const STORY = {
  intro: [
    { who: null, text: 'Long ago the worlds were strung together by light, like lanterns on a single thread.' },
    { who: null, text: 'Then the thread frayed. Hearts forgot they were hearts, and the dark between worlds learned to walk.' },
    { who: null, text: 'They call that walking dark the Hollow.' },
    { who: 'Aurelia', text: 'Sol. Wake up, little spark. The night is at the door, and only one hand can hold the key.' },
    { who: 'Sol', text: '…Master Aurelia? The sky — the stars are going out.' },
    { who: 'Aurelia', text: 'One by one. The Hollow eats the light a world at a time. I cannot follow you where you must go.' },
    { who: 'Aurelia', text: 'Take this. It is called a Radiant Key. It will not make you fearless — it will make your fear mean something.' },
    { who: null, text: 'A key of light settles into Sol\'s grip, warm as a held breath.' },
    { who: 'Aurelia', text: 'Find the worlds the Hollow has darkened. Relight their hearts. And Sol — come back to me.' },
    { who: 'Sol', text: 'I will. I promise.' },
  ],

  hub_first: [
    { who: 'Pip', text: 'Whoa — a keybearer! A real one! The Waystation hasn\'t seen one of you in an age.' },
    { who: 'Pip', text: 'This is the crossroads between worlds. Those shimmering Gateways? Step into one and confirm to travel.' },
    { who: 'Pip', text: 'Right now only Shimmer Shore is lit. Relight a world\'s heart and the next Gateway will open.' },
    { who: 'Pip', text: 'Go on. And hey — try not to become a shadow yourself out there.' },
  ],

  mara: [
    { who: 'Mara', text: 'I keep the lamps here at the Waystation. They dim a little more each night.' },
    { who: 'Mara', text: 'Press your spell key to cast, and switch spells with Q and E. Magic burns MP — but landing strikes refills it.' },
    { who: 'Mara', text: 'Out of trouble? Dodge through it. A roll at the right moment slips clean past a blow.' },
  ],

  shore_enter: [
    { who: null, text: 'Shimmer Shore. The tide comes in black, and the sand remembers no sun.' },
    { who: 'Sol', text: 'A whole world, holding its breath in the dark. Hold on. I\'m coming.' },
  ],
  shore_boss: [
    { who: null, text: 'The water heaves. Something vast and starving uncoils beneath it.' },
    { who: 'Tide-Maw', text: 'ANOTHER LIGHT… TO SWALLOW…' },
    { who: 'Sol', text: 'You\'re not taking this shore. Not while I\'m standing on it.' },
  ],
  shore_clear: [
    { who: null, text: 'The dark tide recedes. Far out, a single star flickers back to life over the water.' },
    { who: 'Sol', text: 'One light, back where it belongs. The cold in my hands feels like… frost. A new spell?' },
    { who: 'Aurelia', text: 'You learned it from the world itself, Sol. Each heart you free will teach you something. Onward.' },
  ],

  forest_enter: [
    { who: null, text: 'Verdant Hollow. The trees grew tall in the dark and learned to listen — and to reach.' },
    { who: 'Sol', text: 'Everything here is awake. And none of it is friendly.' },
  ],
  forest_boss: [
    { who: null, text: 'Roots tear free of the soil and weave themselves a body of thorns.' },
    { who: 'Thorn-Heart', text: 'STAY. GROW STILL. LET THE DARK HOLD YOU LIKE I AM HELD.' },
    { who: 'Sol', text: 'Being held isn\'t the same as being safe. Let go of this world!' },
  ],
  forest_clear: [
    { who: null, text: 'The thorns soften into leaves. Light filters green and gold through the canopy.' },
    { who: 'Sol', text: 'A spark jumps between my fingers — Surge. I\'m getting stronger.' },
  ],

  spire_enter: [
    { who: null, text: 'Cogspire. A city of clockwork that ran on the rhythm of beating hearts — until the hearts stopped.' },
    { who: 'Sol', text: 'The gears are still turning. Turning on nothing. That\'s the saddest sound I\'ve ever heard.' },
  ],
  spire_boss: [
    { who: null, text: 'The great clock at the city\'s heart winds itself into something that wants to keep time forever.' },
    { who: 'Gearwarden', text: 'I WILL WIND THE WORLD DOWN TO A SINGLE, PERFECT, SILENT TICK.' },
    { who: 'Sol', text: 'No. Time\'s supposed to move. So is everyone in it. Wind down yourself!' },
  ],
  spire_clear: [
    { who: null, text: 'The city\'s clock chimes once — true and warm. Lights flutter on in a thousand windows.' },
    { who: 'Sol', text: 'Mend. I can knit a heart back together now. Maybe even my own.' },
    { who: 'Aurelia', text: 'Three worlds relit. The Hollow will not let a fourth go easily. The last Gateway is open, Sol.' },
    { who: 'Aurelia', text: 'Beyond it is the Hollow Throne — and the one who unspooled the thread to begin with.' },
  ],

  throne_enter: [
    { who: null, text: 'The Hollow Throne. Here the dark does not walk. Here it sits, and waits, and remembers being a heart.' },
    { who: 'Hollow King', text: 'You relit three worlds, little spark. Do you know what light is, out here? A smaller darkness. Briefer.' },
    { who: 'Sol', text: 'Then I\'ll be brief and bright, and I\'ll do it again, and again, until the whole sky is full.' },
    { who: 'Hollow King', text: 'How exhausting, to hope. Let me show you rest.' },
  ],
  throne_phase2: [
    { who: 'Hollow King', text: 'Enough. You will not outshine the night. THE NIGHT IS EVERYTHING.' },
  ],
  ending: [
    { who: null, text: 'The Hollow King unravels — not into dark, but into a small, startled light that did not know it could still glow.' },
    { who: 'Hollow King', text: '…oh. It was warm. The whole time. It was warm and I forgot.' },
    { who: null, text: 'The light rises and rejoins the others, and the sky over every world fills, lantern by lantern.' },
    { who: 'Aurelia', text: 'Sol. You did it. Every star is home.' },
    { who: 'Sol', text: 'Not every one. I still have a promise to keep.' },
    { who: null, text: 'The Radiant Key dims gently, its work done — for now. A road of light unrolls toward home.' },
    { who: null, text: '— Thank you for playing KEYSOUL · Echoes of the Heart —' },
  ],
};

export function getDialogue(id) {
  return STORY[id] || null;
}
