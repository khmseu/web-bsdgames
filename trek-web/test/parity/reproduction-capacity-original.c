#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "getpar.h"
#include "trek.h"

static int draws;
double franf(void) { draws++; return 0.5; }
int ranf(int limit) { (void)limit; exit(2); }
void snova(int x, int y) { (void)x; (void)y; exit(2); }
void initquad(int value) { (void)value; exit(2); }
void sector(int *x, int *y) { (void)x; (void)y; exit(2); }
void compkldist(int value) { (void)value; exit(2); }
void attack(int value) { (void)value; exit(2); }
void lose(int value) { (void)value; exit(2); }
void win(void) { exit(2); }
void killb(int x, int y) { (void)x; (void)y; exit(2); }
void killd(int x, int y, int notify) { (void)x; (void)y; (void)notify; exit(2); }
int dumpssradio(void) { exit(2); }
int getynpar(const char *prompt) { (void)prompt; exit(2); }

int
main(int argc, char **argv)
{
	int x, y, holes;

	if (argc != 3) return 2;
	holes = atoi(argv[2]);
	Ship.shipname = "Enterprise"; Ship.cond = GREEN; Ship.quadx = 7; Ship.quady = 7;
	Ship.sectx = 5; Ship.secty = 5; Ship.energy = 5000; Ship.shield = 1500;
	Ship.reserves = 10; Ship.crew = 387;
	Param.energy = 5000; Param.shield = 1500; Param.reserves = 10;
	Param.time = 8; Param.eventdly[E_REPRO] = 2;
	Now.date = 3200; Now.time = 10;
	if (!strcmp(argv[1], "origin")) {
		Quad[1][1].stars = 9; Quad[1][1].holes = holes; Quad[1][1].klings = 8;
	} else if (!strcmp(argv[1], "neighbor")) {
		Quad[1][1].stars = 1; Quad[1][1].klings = 9;
		Quad[0][0].stars = 9; Quad[0][0].holes = holes;
	} else if (!strcmp(argv[1], "blocked")) {
		Quad[1][1].stars = 1; Quad[1][1].klings = 9;
		for (x = 0; x <= 2; x++)
			for (y = 0; y <= 2; y++)
				if (x != 1 || y != 1) {
					Quad[x][y].stars = 9; Quad[x][y].holes = 90;
				}
	} else return 2;
	Now.klings = Quad[1][1].klings;
	Now.resource = Now.klings * Now.time;
	Quad[1][1].qsystemname = Q_DISTRESSED;
	Event[0].evcode = E_REPRO; Event[0].systemname = 1;
	Event[0].date = 3200.05; Event[0].x = Event[0].y = 1;
	Move.time = 0.1; Move.resting = 1;
	events(0);
	fprintf(stderr, "{\"source\":%d,\"first\":%d,\"second\":%d,\"total\":%d,"
	    "\"timeLeft\":%.17g,\"nextAt\":%.17g,\"draws\":%d}\n",
	    Quad[1][1].klings, Quad[0][0].klings, Quad[0][1].klings,
	    Now.klings, Now.time, Event[0].date, draws);
	return 0;
}
