// Timmy: the levels.
//
// Every level is a set of rooms; every room is a map of characters.
// Rows may differ in length (short rows are padded with air).
//
//   #  ground/wall        T  tree trunk (solid wood)   =  plank (stand on it from above, ↓ drops through)
//   |  ladder             ^  spikes                     o  gem
//   r g b y  a key        R G B Y  a lock of that colour (solid until you hold the key)
//   1-9  a door: the two doors with the same digit in one level are linked (↑ to go through)
//   X  the exit           @  the start (once per level)
//   w  a walker           v  a bat
//   u  the umbrella       h  the grappling hook (tools: Timmy keeps them for good)
//   +  a ring for the grappling hook (you hang below it)
//   *  a spring mushroom (bounce up high)   j  a bouncy jelly (it hops; land on it to go up high)
//   c  a caterpillar (a friend: harmless)  n  a little robot that rolls up to you with a tip (the room's talk, in order)
//   (little birds find their own places on the forest grass)
//   l  the flashlight (a tool)   %  a hidden gem: you only see it (and can pick it up) once your flashlight finds it
//   i  a lamp, off (I: already on)   s  a light switch: ↑ turns on every lamp in the room
//   k  a lever: ↑ opens every gate Z in the level, in any room   Z  a gate of iron bars (solid until the lever)
//   ?  a secret: a fake wall or floor that looks solid   _  the hollow behind it (drawn as ground until found)   H  a heart
// Room options: dark: true (you only see what is lit), hiddenDoors: ["2"] (doors you only see in the light)
//
// Themes: forest, castle (outdoors); wood, cave, tower, dungeon, hall (indoors, with a back wall).
//
// Rules (checked by tools/check.js): jump at most 3 tiles up and 4 across,
// every key and the exit reachable, every door has exactly one partner.

const LEVELS = [
  {
    name: T("The Mossy Forest", "Het mossige bos"),
    start: "bos",
    rooms: {
      bos: {
        name: T("The Forest", "Het bos"),
        theme: "forest",
        talk: [T("Hello, Timmy! There is a door in the old oak. Stand in front of it and press ↑.", "Hoi Timmy! In de oude eik zit een deur. Ga ervoor staan en druk op ↑.")],
        map: [
        "################################################################################",
        "#                                                               ################",
        "#                                                               ################",
        "#                                                               ################",
        "#                                                               ################",
        "#                              c  3                             ################",
        "#                             TTTTTTTT                          ################",
        "#                             TTTTTTTT   o o                    ################",
        "#                             TTTTTTTT ======                   ################",
        "#                             TTTTTTTT                            RR           #",
        "#                             TTTTTTTT                    v       RR           #",
        "#                 oo          TTTTTTTT        ==|==               RR           #",
        "#                ====         TTTTTTTT          |     o o   4     RR    o o X  #",
        "# ooo                         TTTTTTTT          |   ########??##################",
        "# ====       oo               TTTTTTTT          |   ########_____H_#############",
        "#           ====              TTTTTTTT          |   ########__o_o_o#############",
        "#                             TTTTTTTT          |   ############################",
        "#       o o                   TTTTTTTT          |       BB                     #",
        "#      =====            o o o TTTTTTTT          |       BB                     #",
        "#                       ##### TTTTTTTT          |       BB                     #",
        "#  @ *    c  n       w  #####1TTTTTTTT  w oco   |       BB    2   o   o        #",
        "###############   ##############################################################",
        "###############^^^##############################################################",
        "################################################################################"
        ]
      },
      boom: {
        name: T("Inside the Old Oak", "In de oude eik"),
        theme: "wood",
        map: [
        "##################",
        "#                #",
        "#                #",
        "#                #",
        "#                #",
        "#                #",
        "#    b uo        #",
        "#   ======       #",
        "#                #",
        "#           o  3 #",
        "#          ======#",
        "#                #",
        "#     o o        #",
        "# =|======       #",
        "#  |             #",
        "#  |             #",
        "#  |             #",
        "#  |        v    #",
        "#  |         #####",
        "#  |         #####",
        "#  |         ?___#",
        "#  |         ?ooH#",
        "# =|====     #####",
        "#                #",
        "#         c  o   #",
        "#        ======= #",
        "#                #",
        "#    o           #",
        "# =======        #",
        "#                #",
        "#           o o  #",
        "#       ======== #",
        "#                #",
        "#  1      ^^^^^  #",
        "##################",
        "##################"
        ]
      },
      grot: {
        name: T("The Glow Cave", "De gloeigrot"),
        theme: "cave",
        talk: [T("So many crystals! Only someone with an umbrella can float all the way across.", "Wat een kristallen! Alleen wie een paraplu heeft, kan helemaal naar de overkant zweven.")],
        map: [
        "############################################################",
        "#                                                          #",
        "#                                                          #",
        "#                                                          #",
        "#                                                          #",
        "#  2   n                              o r o          oo 4  #",
        "###########                           #####         |======#",
        "###########                           #####         |      #",
        "#                                                   |      #",
        "#               o o                                 |      #",
        "#             #######                               |      #",
        "#             #######                               |      #",
        "#                                                   |      #",
        "#                         o o                       |      #",
        "#                       =======                     |      #",
        "#                                                   |      #",
        "#                                                   |      #",
        "#                                  o                |    o #",
        "#                     v          ######             |    o #",
        "#                                ######             |      #",
        "#                                                   |      #",
        "#                                         o         |      #",
        "#                                                   |      #",
        "#                                                   | o o  #",
        "#    o o              ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ |  o j #",
        "##?????#####################################################",
        "##_____#####################################################",
        "##o_o_H#####################################################",
        "############################################################",
        "############################################################"
        ]
      }
    }
  },
  {
    name: T("The Bell Castle", "Het klokkenkasteel"),
    start: "plein",
    rooms: {
      plein: {
        name: T("The Courtyard", "De binnenplaats"),
        theme: "castle",
        talk: [T("Rings in the great hall? With a grappling hook you can reach them. Try the battlements!", "Ringen in de grote zaal? Met een grijphaak kun je erbij. Kijk eens op de kasteelmuur!")],
        map: [
        "##########################################################################################",
        "#                                                                         ################",
        "#                                                                         ################",
        "#                2                                                        ################",
        "#               ####                                                      ################",
        "#               ####                                                      ################",
        "#               #### # o # o # o # o # o # oh# o #                        ################",
        "#               ###################################                       ################",
        "#               ####                                                      ################",
        "#               ####                                                      ################",
        "#               ####                                   o    v             ################",
        "#               ####                                 =====                ################",
        "#               ####          v                                           ################",
        "#               ####                                                      ################",
        "#               ####                                         o            ################",
        "#               ####                            o          =====          GG       YY    #",
        "#               ####                            o                         GG       YY    #",
        "#               ####                                                      GG       YY    #",
        "#               ####                                               o      GG       YY    #",
        "#      oo       ####               o o                           =====    GG       YY    #",
        "#     ====      ?__#      o       =====     o o                           GG       YY    #",
        "#               ?oH#                                   o oo               GG       YY    #",
        "#  @    n  w   1####    w     ^^^   c   w       j           c             GG   3 4 YY  5 #",
        "##########################################################################################",
        "##########################################################################################",
        "##########################################################################################"
        ]
      },
      toren: {
        name: T("The Bell Tower", "De klokkentoren"),
        theme: "tower",
        map: [
        "####################",
        "#                  #",
        "######             #",
        "##___?             #",
        "##oHo?    g o      #",
        "######  ######     #",
        "#                  #",
        "#                2 #",
        "#              ====#",
        "#                  #",
        "#           o      #",
        "#        ======    #",
        "#                  #",
        "#    o             #",
        "#  =====           #",
        "#                  #",
        "#          o       #",
        "#        =====     #",
        "#                  #",
        "#       v          #",
        "#              ====#",
        "#                  #",
        "#           o      #",
        "#         =====    #",
        "#                  #",
        "#     o            #",
        "#==|=====          #",
        "#  |               #",
        "#  |               #",
        "#  |               #",
        "#  |      v        #",
        "#  |               #",
        "#  |               #",
        "#  |               #",
        "#  |               #",
        "#  |               #",
        "#=====             #",
        "#                  #",
        "#       o          #",
        "#     ======       #",
        "#                  #",
        "#              o   #",
        "#            ======#",
        "#                  #",
        "#        o         #",
        "#      ======      #",
        "#                  #",
        "#  1          ^^^^^#",
        "####################",
        "####################"
        ]
      },
      kelder: {
        name: T("The Cellars", "De kelders"),
        theme: "dungeon",
        map: [
        "######################################################################",
        "#                                                                    #",
        "#                                                                    #",
        "#                                                                    #",
        "#  3                                                      o   o   4  #",
        "#########                                               ====|========#",
        "#########                                                   |        #",
        "#                                                           |        #",
        "#             o o                                           |        #",
        "#           ######                                          |        #",
        "#           ######                 v                        |        #",
        "#                                                           |        #",
        "#                     o o                         v         |        #",
        "#                   ======                                  |        #",
        "#                                                           |        #",
        "#                              o                            |        #",
        "#                             ###    o         o            |      o #",
        "#                             ###                           |    oo  #",
        "#                     w       ###         w         w       |   y  o #",
        "#######################?????########   #######   #####################",
        "#######################o___H########^^^#######^^^#####################",
        "######################################################################"
        ]
      },
      zaal: {
        name: T("The Great Hall", "De grote zaal"),
        theme: "hall",
        map: [
        "##################################################",
        "#                                  +             #",
        "######                                           #",
        "##                                  o            #",
        "##ooH                                   c o   X  #",
        "######                                ############",
        "#                   v                            #",
        "#  r o                        o                  #",
        "# ==|==                   + =====                #",
        "#   |                                            #",
        "#   |                   o                        #",
        "#   |                +                           #",
        "#   |                                            #",
        "#   |                                            #",
        "#   |                                            #",
        "#   |          o                                 #",
        "#   |        =====                    ############",
        "#   |                                 R          #",
        "#   |    o                            R          #",
        "#   |  =====                          R          #",
        "#   |                                 R          #",
        "#  5|         ^^^^^^^         w       R  o o o o #",
        "##################################################",
        "##################################################"
        ]
      }
    }
  },
  {
    name: T("The Dark Mine", "De donkere mijn"),
    start: "mijningang",
    rooms: {
      mijningang: {
        name: T("The Mine Entrance", "De mijningang"),
        theme: "cave",
        talk: [T("It is pitch dark in the mine! There is a flashlight just inside. Shine it everywhere: some things only show up in the light.", "Het is pikdonker in de mijn! Vlak achter de ingang ligt een zaklamp. Schijn overal: sommige dingen zie je alleen in het licht.")],
        map: [
        "####################################",
        "#                                  #",
        "#                                  #",
        "#                                  #",
        "#                                  #",
        "#                                  #",
        "#                                  #",
        "#                                  #",
        "#                                  #",
        "#              o o                 #",
        "#             =====                #",
        "#                                  #",
        "#  @     n            c  o o    1  #",
        "##################????##############",
        "##################o__o##############",
        "####################################"
        ]
      },
      mijngangen: {
        name: T("The Mine Shafts", "De mijngangen"),
        theme: "cave",
        dark: true,
        hiddenDoors: ["2"],
        map: [
        "######################################################################",
        "#                                                   ##################",
        "#                                                   ##################",
        "#                                                   ##################",
        "#                                                   ##################",
        "#     2   %     %                                   ##################",
        "############# =====                                 ##################",
        "#############                                       ##################",
        "#                     %                             ##################",
        "#                   ===== i                         ##################",
        "#                                                   ##################",
        "#                                %                  ##################",
        "#                         ====|====                 ##################",
        "#                             |                     ##################",
        "#                             |                     ##################",
        "#             i               |                     ##################",
        "#                             |                     ##################",
        "#                             |           v         ##################",
        "#                             |                     ##################",
        "#                             |                     ##################",
        "#                       v     |                     ZZ               #",
        "#                             |                     ZZ               #",
        "#                   i         |   i      o oi       ZZ               #",
        "#     I                       |         =====       ZZ               #",
        "#                             |                     ZZ               #",
        "#                             |                     ZZ               #",
        "#  1     l  %   ^^^   %     s |     w %       w%    ZZ    %  %   X   #",
        "#####################?????############################################",
        "#####################o_%_H############################################",
        "######################################################################"
        ]
      },
      machinekamer: {
        name: T("The Machine Room", "De machinekamer"),
        theme: "dungeon",
        dark: true,
        map: [
        "########################################",
        "#                                      #",
        "#                                      #",
        "#                                      #",
        "#                                      #",
        "#                             %     k  #",
        "#                 v         =====#######",
        "#                                #######",
        "#                       %              #",
        "#                     =====            #",
        "#         i         i         i        #",
        "#                %                     #",
        "#               =====          v       #",
        "#                        %             #",
        "#  2  s     ^^^         w         %    #",
        "##########################????##########",
        "##########################%_Ho##########",
        "########################################"
        ]
      }
    }
  }
];

if (typeof module !== "undefined") module.exports = { LEVELS };
