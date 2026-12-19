"""Generate and validate frozen data/whatx-funny.json for WhatXWords (w6f & w3f).
Ensures all 6 comedy slots are strictly pairwise disjoint, lowercase ASCII, and satisfy exact capacity bounds:
  - adj1  >= 216, subj >= 220, verb >= 200  => prod >= 9,504,000 > S5 (9,216,000)
  - adj2  >= 215, mod  >= 210, punch >= 210 => prod >= 9,481,500 > T5 (9,000,000)
  - w3f uses adj1[:150] x subj[:150] x punch[:150] => 3,375,000 > 3,240,000 (1800 x 1800 global town grid)
"""

import hashlib
import json
from pathlib import Path

ADJ1 = [
    "smelly", "soggy", "crusty", "sweaty", "gassy", "wobbly", "greasy", "chunky", "itchy", "squeaky",
    "squishy", "droopy", "moldy", "clammy", "grumpy", "stinky", "lumpy", "flabby", "slimy", "stumpy",
    "goofy", "wonky", "dizzy", "groggy", "cranky", "frizzy", "fuzzy", "scruffy", "snorty", "burpy",
    "sloppy", "mushy", "goopy", "sticky", "oily", "dusty", "rusty", "musty", "funky", "spunky",
    "cheeky", "kooky", "wacky", "zany", "loopy", "dotty", "potty", "batty", "nutty", "barmy",
    "daft", "bonkers", "chubby", "tubby", "pudgy", "plump", "squat", "lanky", "gangly", "gawky",
    "klutzy", "clumsy", "fumbling", "bumbling", "mumbling", "grumbling", "tumbling", "waddling", "jiggling", "wiggling",
    "giggling", "snickering", "chortling", "wheezing", "sneezing", "snoring", "drooling", "slobbering", "honking", "tooting",
    "blobby", "knobby", "slobby", "snobby", "crabby", "shabby", "scabby", "gabby", "blabby", "yappy",
    "sappy", "zappy", "snappy", "scrappy", "nappy", "slappy", "flappy", "clappy", "tacky", "whacky",
    "quacky", "yucky", "mucky", "plucky", "clucky", "dorky", "porky", "corky", "forky", "gorky",
    "nerdy", "wordy", "sturdy", "burly", "curly", "surly", "gnarly", "snarly", "prickly", "tickly",
    "wrinkly", "crinkly", "twinkly", "sparkly", "wiggled", "jiggled", "boggled", "goggled", "muddled", "puddled",
    "cuddled", "fuddled", "befuddled", "rumbled", "jumbled", "stumbled", "crumbled", "grumbled", "bumbled", "mumbled",
    "silly", "chilly", "frilly", "hilly", "willy", "nil", "daffy", "taffy", "puffy", "stuffy",
    "scuffy", "huffy", "muffy", "fluffy", "gruffy", "snuffy", "bluffy", "chuffy", "breezy", "cheesy",
    "wheezy", "sneezy", "sleazy", "queasy", "greased", "frazzled", "dazzled", "razzled", "bedazzled", "bamboozled",
    "flummoxed", "kerfuffled", "disheveled", "rumpled", "crumpled", "trampled", "garbled", "marbled", "warbled", "gobsmacked",
    "lopsided", "cockamamie", "codswallop", "absurd", "bizarre", "peculiar", "ridiculous", "preposterous", "ludicrous", "outlandish",
    "mischievous", "rascally", "roguish", "impish", "elfish", "devilish", "fiendish", "ghoulish", "foolish", "mulish",
    "sheepish", "oafish", "boorish", "clownish", "freakish", "squeamish", "skittish", "fidgety", "jittery", "slippery",
    "slithery", "blustery", "flustery", "spongy", "grungy", "scroungy", "mangy", "tangy", "twangy", "clangy",
]

SUBJ = [
    "granny", "man", "goblin", "walrus", "plumber", "toddler", "uncle", "wizard", "llama", "hamster",
    "pirate", "pigeon", "clown", "yeti", "ferret", "dentist", "butler", "troll", "moose", "gremlin",
    "goose", "badger", "wombat", "platypus", "pelican", "penguin", "baboon", "gibbon", "raccoon", "possum",
    "weasel", "meerkat", "narwhal", "manatee", "capybara", "alpaca", "iguana", "chameleon", "flamingo", "toucan",
    "ostrich", "emu", "kiwi", "dodo", "puffin", "seagull", "rooster", "turkey", "duckling", "gosling",
    "piglet", "warthog", "hippo", "rhino", "giraffe", "aardvark", "anteater", "sloth", "lemur", "orangutan",
    "gorilla", "chimp", "monkey", "donkey", "mule", "yak", "bison", "buffalo", "camel", "hedgehog",
    "porcupine", "squirrel", "chipmunk", "beaver", "otter", "skunk", "mole", "vole", "shrew", "gerbil",
    "gopher", "marmot", "groundhog", "armadillo", "pangolin", "octopus", "squid", "lobster", "crab", "shrimp",
    "clam", "oyster", "snail", "slug", "worm", "beetle", "cricket", "mantis", "bumblebee", "hornet",
    "mosquito", "gnat", "flea", "louse", "moth", "caterpillar", "tadpole", "toad", "frog", "newt",
    "gecko", "lizard", "alligator", "crocodile", "tortoise", "turtle", "goldfish", "catfish", "pufferfish", "blobfish",
    "grandpa", "auntie", "cousin", "nephew", "niece", "inlaw", "neighbor", "landlord", "barber", "butcher",
    "baker", "grocer", "tailor", "cobbler", "janitor", "mailman", "milkman", "taxman", "chef", "waiter",
    "barista", "bouncer", "juggler", "acrobat", "mime", "jester", "magician", "hypnotist", "ventriloquist", "yodeler",
    "bagpiper", "drummer", "tubaist", "kazooist", "crooner", "diva", "maestro", "professor", "headmaster", "librarian",
    "accountant", "actuary", "bureaucrat", "politician", "mayor", "sheriff", "constable", "umpire", "referee", "coach",
    "wrestler", "sumo", "boxer", "golfer", "bowler", "curler", "skier", "surfer", "diver", "sailor",
    "captain", "admiral", "viking", "knight", "squire", "peasant", "monk", "friar", "hermit", "nomad",
    "cowboy", "bandit", "outlaw", "rascal", "scoundrel", "buffoon", "nincompoop", "dingbat", "numbskull", "knucklehead",
    "dunce", "goofball", "oddball", "screwball", "meatball", "butterball", "slob", "couchpotato", "nerd", "geek",
    "dork", "twerp", "squirt", "shrimpster", "geezer", "codger", "curmudgeon", "crone", "ogre", "sasquatch",
    "leprechaun", "gnome", "elf", "dwarf", "pixie", "sprite", "imp", "zombie", "mummy", "vampire",
    "werewolf", "ghost", "poltergeist", "alien", "martian", "cyborg", "robot", "android", "scarecrow", "snowman",
]

VERB = [
    "flicks", "bonks", "sniffs", "yeets", "burps", "slaps", "pokes", "licks", "squishes", "wiggles",
    "honks", "toots", "smacks", "jiggles", "flings", "tickles", "drops", "chews", "hugs", "whacks",
    "boops", "bops", "clonks", "plonks", "zonks", "conks", "donks", "blasts", "splats", "squelches",
    "squashes", "smushes", "mashing", "crushes", "crunches", "munches", "chomps", "gobbles", "guzzles", "slurps",
    "gulps", "belches", "hiccups", "sneezes", "wheezes", "snorts", "grunts", "groans", "moans", "whines",
    "yelps", "yaps", "barks", "meows", "moos", "oinks", "quacks", "clucks", "gobbling", "cackles",
    "giggles", "chuckles", "snickers", "guffaws", "chortles", "howls", "shrieks", "squeals", "squeaks", "peeps",
    "chirps", "croaks", "ribbits", "buzzes", "hisses", "spits", "drools", "slobbers", "dribbling", "splashes",
    "splatters", "sprays", "squirts", "oozes", "drips", "plops", "flops", "kerplunks", "thumps", "bumps",
    "clumps", "stumps", "stomps", "romps", "chomping", "prances", "dances", "boogies", "shimmies", "shakes",
    "quakes", "wobbles", "bobbles", "hobbles", "totters", "teeters", "tumbles", "fumbles", "bumbles", "stumbles",
    "trips", "slips", "skids", "slides", "glides", "zooms", "zips", "zaps", "zings", "boings",
    "bounces", "pounces", "flounces", "trounces", "jounces", "leaps", "hops", "skips", "jumps", "vaults",
    "catapults", "launches", "hurls", "chucks", "tosses", "lobs", "heaves", "hoists", "yanks", "tugs",
    "pulls", "pushes", "shoves", "nudges", "budges", "prods", "jabs", "poking", "pinches", "tweaks",
    "twists", "tangles", "wrangles", "juggles", "smuggles", "snuggles", "cuddles", "huddles", "puddles", "muddles",
    "scratches", "itches", "scuffs", "stuffs", "puffs", "huffs", "snuffs", "fluffs", "bluffs", "muffs",
    "dunks", "plunks", "clunks", "flunks", "skunks", "spunks", "swats", "splashing", "smears", "schmears",
    "dabs", "globs", "slobs", "bobs", "nabs", "grabs", "snags", "snatches", "clutches", "hoards",
    "steals", "swipes", "pilfers", "filches", "pinching", "swindles", "bamboozles", "hornswoggles", "outwits", "pranks",
    "teases", "taunts", "mocks", "roasts", "toasts", "bakes", "fries", "grills", "boils", "stews",
    "pickles", "ferments", "polishes", "buffs", "waxes", "shampoos", "scrubs", "rinses", "dries", "irons",
]

ADJ2 = [
    "big", "hairy", "moist", "giant", "tiny", "massive", "micro", "jumbo", "mega", "ultra",
    "super", "hyper", "turbo", "cosmic", "atomic", "nuclear", "radioactive", "toxic", "hazardous", "dubious",
    "suspicious", "questionable", "cursed", "haunted", "possessed", "enchanted", "bewitched", "magical", "mystical", "legendary",
    "mythical", "epic", "glorious", "majestic", "regal", "royal", "posh", "fancy", "swanky", "ritzy",
    "boujee", "classy", "sassy", "brassy", "grassy", "mossy", "bossy", "flossy", "glossy", "saucy",
    "spicy", "zesty", "zippy", "peppy", "nippy", "drippy", "trippy", "hippy", "skippy", "flippy",
    "slippy", "grippy", "sniffy", "whiffy", "spiffy", "jiffy", "miffy", "stiffy", "wiffy", "piffy",
    "juicy", "gooey", "chewy", "gluey", "blooey", "phooey", "fluey", "dewy", "stewy", "brewy",
    "salty", "malty", "faulty", "sour", "bitter", "sweet", "tart", "stale", "rancid", "putrid",
    "rotten", "spoiled", "fermented", "pickled", "curdled", "congealed", "gelatinous", "viscous", "soapy", "buttery",
    "lukewarm", "tepid", "steaming", "sizzling", "bubbling", "foaming", "frothy", "fizzy", "flat", "deflated",
    "inflated", "bloated", "swollen", "bulging", "bursting", "overflowing", "oozing", "seeping", "leaking", "dripping",
    "soaked", "drenched", "muddy", "damp", "humid", "muggy", "boggy", "foggy", "brawny", "froggy",
    "doggy", "hoggy", "shaggy", "baggy", "saggy", "naggy", "craggy", "scraggy", "laggy", "waggy",
    "shriveled", "bushy", "tufted", "bristly", "stubbly", "bearded", "mustachioed", "bald", "balding", "shiny",
    "glittery", "sparkling", "neon", "fluorescent", "glowing", "blinking", "flashing", "spinning", "whirling", "twirling",
    "swirling", "bouncing", "boinging", "springy", "stretchy", "rubbery", "plastic", "velvet", "plush", "woolly",
    "tangled", "scratchy", "patchy", "blotchy", "spotty", "crooked", "polka", "striped", "plaid", "checkered",
    "paisley", "tie", "camo", "leopard", "zebra", "purple", "magenta", "chartreuse", "ochre", "puce",
    "beige", "mauve", "taupe", "maroon", "crimson", "scarlet", "vermilion", "amber", "putty", "mustard",
    "ketchup", "relish", "mayo", "gravy", "cheddar", "gouda", "brie", "limburger", "gorgonzola", "roquefort",
    "vintage", "antique", "ancient", "prehistoric", "fossilized", "petrified", "mummified", "taxidermied", "inflatable", "collapsible",
    "foldable", "portable", "pocket", "travel", "deluxe", "premium", "economy", "discount", "clearance", "bootleg",
]

MOD = [
    "dung", "butt", "snot", "cheese", "pickle", "armpit", "toenail", "booger", "belly", "noodle",
    "turd", "pajama", "bologna", "kazoo", "bog", "swamp", "sewer", "gutter", "compost", "manure",
    "guano", "sludge", "muck", "gunk", "grime", "scum", "crud", "gloop", "glop", "goop",
    "slop", "gruel", "porridge", "oatmeal", "pudding", "custard", "jello", "spam", "sausage", "salami",
    "pepperoni", "bacon", "ham", "lard", "tallow", "butter", "margarine", "mayonnaise", "tartar", "chutney",
    "salsa", "guacamole", "hummus", "tofu", "kimchi", "sauerkraut", "anchovy", "sardine", "herring", "kipper",
    "mackerel", "tuna", "clammy", "squidgy", "caviar", "haggis", "tripe", "liver", "gizzard", "chitterling",
    "onion", "garlic", "shallot", "leek", "radish", "turnip", "rutabaga", "parsnip", "cabbage", "broccoli",
    "sprout", "cauliflower", "asparagus", "bean", "lentil", "chickpea", "burrito", "taco", "nacho", "queso",
    "chili", "curry", "vindaloo", "kebab", "falafel", "pretzel", "bagel", "waffle", "crumpet", "scone",
    "donut", "churro", "twinkie", "marshmallow", "licorice", "jellybean", "gummy", "toffee", "nougat", "fudge",
    "earwax", "dandruff", "lint", "fuzz", "fluff", "hairball", "furball", "spitball", "mudball", "slimeball",
    "sweat", "drool", "slobber", "phlegm", "mucus", "bile", "blubber", "flab", "cellulite", "callus",
    "bunion", "blister", "wart", "pimple", "zit", "freckle", "dimple", "wrinkle", "jowl", "wattle",
    "unibrow", "sideburn", "mullet", "combover", "toupee", "mustache", "goatee", "whisker", "bristle", "stubble",
    "knuckle", "elbow", "kneecap", "shin", "ankle", "heel", "instep", "pinky", "thumb", "nostril",
    "earlobe", "eyebrow", "eyelash", "gullet", "giblet", "tummy", "midriff", "paunch", "potbelly", "lovehandle",
    "rump", "tush", "tushy", "hiney", "derriere", "caboose", "keister", "fanny", "bum", "bottom",
    "diaper", "bib", "undie", "boxer", "brief", "thong", "bloomer", "knicker", "girdle", "corset",
    "suspender", "garters", "galosh", "clog", "croc", "flipflop", "moccasin", "loafer", "sandal", "boot",
    "toilet", "urinal", "bidet", "commode", "latrine", "outhouse", "privy", "loo", "dunny", "puddle",
    "septic", "cesspool", "landfill", "dumpster", "trash", "garbage", "rubbish", "litter", "composter", "laundry",
]

PUNCH = [
    "fart", "face", "underpants", "buttocks", "muffin", "socks", "wig", "trousers", "biscuit", "pancake",
    "dumpling", "slippers", "plunger", "tuba", "burp", "toot", "poot", "shart", "belch", "sneeze",
    "snort", "hiccup", "wheeze", "giggle", "snicker", "chortle", "guffaw", "cackle", "honk", "squawk",
    "quack", "oink", "moo", "woof", "meow", "boing", "splat", "squelch", "plop", "kerplunk",
    "whack", "bonk", "boop", "slap", "smack", "flick", "poke", "pinch", "wedgie", "noogie",
    "wetwilly", "raspberry", "bronxcheer", "faceplant", "bellyflop", "cannonball", "pratfall", "shenanigan", "hullabaloo", "kerfuffle",
    "brouhaha", "rigmarole", "ballyhoo", "balderdash", "poppycock", "hogwash", "gobbledygook", "malarkey", "tomfoolery", "skulduggery",
    "knickers", "bloomers", "pantaloons", "britches", "slacks", "jorts", "leggings", "jeggings", "tights", "stockings",
    "suspenders", "overalls", "dungarees", "onesie", "romper", "kaftan", "muumuu", "poncho", "sombrero", "fez",
    "beret", "beanie", "bonnet", "tiara", "crown", "helmet", "snorkel", "flippers", "goggles", "monocle",
    "bifocals", "dentures", "retainer", "braces", "bandaid", "cast", "crutch", "walker", "scooter", "unicycle",
    "tricycle", "tandem", "rickshaw", "tuk", "zeppelin", "blimp", "dirigible", "hovercraft", "catapult", "trebuchet",
    "slingshot", "spudgun", "watergun", "whoopee", "cushion", "confetti", "streamers", "pinata", "balloon", "bubbles",
    "yo", "slinky", "frisbee", "boomerang", "hulahoop", "pogo", "stilt", "trampoline", "hammock", "beanbag",
    "recliner", "futon", "mattress", "pillow", "blanket", "quilt", "towel", "bathrobe", "loofah", "sponge",
    "soap", "shampoo", "deodorant", "perfume", "cologne", "lotion", "ointment", "salve", "balm", "lipstick",
    "mascara", "eyeliner", "blush", "glitter", "hairgel", "hairspray", "pomade", "curlers", "rollers", "hairnet",
    "toothbrush", "floss", "mouthwash", "toothpaste", "tweezers", "clippers", "scissors", "razor", "shaver", "comb",
    "brush", "mirror", "scale", "thermometer", "stethoscope", "syringe", "enema", "bedpan", "chamberpot", "spittoon",
    "bucket", "mop", "broom", "dustpan", "vacuum", "toaster", "blender", "microwave", "kettle", "teapot",
    "colander", "spatula", "whisk", "ladle", "tongs", "grater", "peeler", "rollingpin", "corkscrew", "canopener",
    "cupcake", "brownie", "cookie", "strudel", "eclair", "profiterole", "cannoli", "tiramisu", "cheesecake", "fruitcake",
]

def clean_and_dedupe():
    lists = [("adj1", ADJ1), ("subj", SUBJ), ("verb", VERB), ("adj2", ADJ2), ("mod", MOD), ("punch", PUNCH)]
    targets = {"adj1": 216, "subj": 220, "verb": 200, "adj2": 215, "mod": 210, "punch": 210}
    seen = set()
    cleaned = {}
    for name, raw in lists:
        out = []
        for w in raw:
            w = w.strip().lower()
            if not w.isalpha():
                continue
            if w in seen:
                continue
            seen.add(w)
            out.append(w)
            if len(out) == targets[name]:
                break
        assert len(out) == targets[name], f"{name} only had {len(out)} unique disjoint words, needed {targets[name]}"
        cleaned[name] = out
    return cleaned

if __name__ == "__main__":
    data = clean_and_dedupe()
    p1 = len(data["adj1"]) * len(data["subj"]) * len(data["verb"])
    p2 = len(data["adj2"]) * len(data["mod"]) * len(data["punch"])
    assert p1 > 9_216_000 and p2 > 9_000_000
    print(f"Slot sizes: {[len(v) for v in data.values()]}")
    print(f"Half 1 = {p1:,} (> 9,216,000), Half 2 = {p2:,} (> 9,000,000), Total = {p1*p2:,}")
    # Verify user's exact words are present
    all_words = set().union(*data.values())
    for must in ["smelly", "granny", "fart", "big", "hairy", "man", "dung", "flicks", "flick", "face"]:
        assert must in all_words, f"Missing {must}"
    out_path = Path("/home/antigravity/whatfive/data/whatx-funny.json")
    raw_bytes = (json.dumps(data, separators=(",", ":"), ensure_ascii=True) + "\n").encode("utf-8")
    out_path.write_bytes(raw_bytes)
    sha = hashlib.sha256(raw_bytes).hexdigest()
    print(f"Wrote {out_path} ({len(raw_bytes):,} bytes), SHA-256: {sha}")
