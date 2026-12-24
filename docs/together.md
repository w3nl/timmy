# Playing together: two players in one level

Two friends, each on their own device, in the same level at the same time, helping each other to the exit. This is the whole idea; **step 1 is built** (`js/net.js`, `js/coop.js`; how it works is in `AGENTS.md`), the other steps are plans.

## The idea

- **👥 Play together** on the title screen: type your name, make a room, share the link or the five-letter code. Two players, no accounts, no chat with strangers. The one who made the room chooses the levels on their own world map.
- **You share** the keys, gems, opened locks, levers and gates, secret places and the tools you find. **Your own** are your hearts, your checkpoint and the tool in your hand. So each can explore another branch, and a key found in one room opens the lock where your friend is waiting.
- **You may be in different rooms.** An arrow at the edge of the picture, or above the right door, points to your friend.
- **The level is done when you both stand at the exit**, and it counts for both: each gets the flag and the score in their own save.
- **Nobody gets stuck:** when your friend leaves or the connection drops, you play on alone; every level stays playable on your own. Whoever comes back after the other finished the level gets it too. While the host is away the guest can start a level alone, and is not pulled out of it when the host returns: the next level is together again.
- The guest wears a teal beanie and a purple jacket, so you can tell each other apart; your names float over your heads.

## Step 1: walking around together (built)

The room, seeing each other, shared progress, rafts, lifts and creatures in the same place for both, and going to the exit together. On the website and in the Android app; it is not offered in the browser extensions, the Linux and TV apps or in a frame on another site.

## Step 2: helping each other

- **A leg-up:** stand on your friend's head and jump: just over four tiles instead of three.
- **A hand:** pull your friend up or across with the grappling hook.
- **Light for two:** your flashlight already lights your friend's way in step 1; make what it finds (hidden gems and doors) something to look for together.
- **Luring:** creatures go for the nearest player (already so in step 1), so one draws the toad's attention while the other jumps on its back.
- **A bubble:** float to your friend's last door when you are lost or cannot get back. Needed as soon as there is a leg-up: it reaches places that `npm run check` does not know, so there must always be a way out.
- **Signals without a chat:** *come here*, *wait*, *help* and *look there*, as little pictures over your head.

## Step 3: a land made for two

**The Twin Isles**, an optional extra on the world map: the story stays complete for who plays alone.

- **Pressure plates** that hold a gate open only while someone stands on them.
- **A double lever:** both must be pulled within two seconds of each other.
- **A seesaw:** one jumps on it and the other flies up.
- **Tools shared out:** one finds the umbrella, the other the hook, and each needs what the other can do.
- The bubble goes to the last door you **both** went through here, or a gate could close behind one of you for good.
- Start with one trial level, and teach `tools/check.js` to search with two players before making more.

## Step 4: perhaps later

The other apps, and two controllers on one screen (couch co-op, best on a TV). Two on one screen needs a camera for two or a split picture, and no network.

## What we agreed on technically

- Peer to peer, as in Svenska Rallyt: public Nostr relays to find each other, WebRTC between the players, our TURN key service where a network needs it. No game server.
- Shared progress only ever grows, so messages may arrive late, twice or in another order.
- The world goes on for both: a menu does not stop your friend.
- The two games compare the **levels**, not the version number, so the website and an app that is a version behind can still play together when the levels are equal.
- Every message is checked; anyone with the code is trusted to play nicely, not to send sound data.
