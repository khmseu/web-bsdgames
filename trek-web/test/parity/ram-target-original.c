#include <setjmp.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "trek.h"

static jmp_buf outcome;
static int draws, result;

int ranf(int limit)
{
	(void)limit;
	draws++;
	return 0;
}

double franf(void)
{
	fprintf(stderr, "Unexpected fractional random draw\n");
	exit(2);
}

unsigned int sleep(unsigned int seconds) { (void)seconds; return 0; }
void win(void) { result = 1; longjmp(outcome, 1); }
void lose(int reason) { result = -reason; longjmp(outcome, 1); }
void undock(int value) { (void)value; fprintf(stderr, "Unexpected undock\n"); exit(2); }

int main(int argc, char **argv)
{
	int target, remaining, nav_damaged;
	if (argc != 4) return 2;
	target = argv[1][0]; remaining = atoi(argv[2]); nav_damaged = atoi(argv[3]);
	if (!strchr("K#*@", target) || (remaining != 0 && remaining != 1) ||
	    (nav_damaged != 0 && nav_damaged != 1)) return 2;
	Ship.ship = ENTERPRISE; Ship.shipname = "Enterprise";
	Ship.quadx = Ship.quady = 3; Ship.sectx = Ship.secty = 5;
	Ship.cond = GREEN; Ship.crew = 387; Ship.shldup = 1;
	Game.skill = 1;
	Now.date = 3200; Now.time = 10;
	Now.klings = target == KLINGON ? 1 + remaining : 1;
	Now.resource = Now.klings * Now.time;
	Quad[3][3].scanned = target == KLINGON ? 100 : target == BASE ? 10 : 1;
	memset(Sect, '.', sizeof(Sect)); Sect[5][5] = ENTERPRISE; Sect[5][6] = target;
	if (target == KLINGON) {
		Quad[3][3].klings = 1;
		Etc.nkling = 1; Etc.klingon[0].x = 5; Etc.klingon[0].y = 6;
	}
	if (target == BASE) {
		Quad[3][3].bases = 1; Now.bases = 1;
		Now.base[0].x = Now.base[0].y = 3;
		Etc.starbase.x = 5; Etc.starbase.y = 6;
	}
	if (nav_damaged) {
		Event[0].evcode = E_FIXDV; Event[0].systemname = SINS; Event[0].date = 3201;
	}
	if (!setjmp(outcome)) ram(5, 6);
	fprintf(stderr, "{\"result\":%d,\"klingons\":%d,\"killed\":%d,"
	    "\"quadrantKlingons\":%d,\"localEnemies\":%d,\"bases\":%d,"
	    "\"quadrantBases\":%d,\"basePenalty\":%d,\"casualties\":%d,"
	    "\"crew\":%d,\"shieldsUp\":%s,\"target\":\"%c\",\"draws\":%d}\n",
	    result, Now.klings, Game.killk, Quad[3][3].klings, Etc.nkling,
	    Now.bases, Quad[3][3].bases, Game.killb, Game.deaths, Ship.crew,
	    Ship.shldup ? "true" : "false", Sect[5][6], draws);
	return 0;
}
