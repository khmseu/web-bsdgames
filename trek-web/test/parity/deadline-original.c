#include <setjmp.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "getpar.h"
#include "trek.h"

static jmp_buf loss;
static int lost, draws;

int ranf(int limit) { (void)limit; fprintf(stderr, "Unexpected integer draw\n"); exit(2); }
double franf(void) { draws++; return 0.5; }
void snova(int x, int y) { (void)x; (void)y; exit(2); }
void initquad(int value) { (void)value; exit(2); }
void killb(int x, int y) { (void)x; (void)y; exit(2); }
void sector(int *x, int *y) { (void)x; (void)y; exit(2); }
void compkldist(int value) { (void)value; exit(2); }
void attack(int value) { (void)value; exit(2); }
void lose(int reason) { lost = reason; longjmp(loss, 1); }
int dumpssradio(void) { return 0; }
int getynpar(const char *prompt) { (void)prompt; exit(2); }

int
main(int argc, char **argv)
{
	double duration, remaining, offset;
	int slot;

	if (argc != 5) return 2;
	duration = strtod(argv[2], NULL);
	remaining = strtod(argv[3], NULL);
	offset = strtod(argv[4], NULL);
	Ship.shipname = "Enterprise"; Ship.cond = GREEN; Ship.energy = 5000;
	Ship.shield = 1500; Ship.reserves = 10;
	Param.energy = 5000; Param.shield = 1500; Param.reserves = 10;
	Param.time = 8; Param.eventdly[E_SNAP] = 0.5; Param.regenfac = 0.2;
	Now.date = 3200; Now.time = remaining; Now.resource = remaining;
	Now.klings = 1; Move.time = duration; Move.resting = 1;
	if (strcmp(argv[1], "repair") == 0 || strcmp(argv[1], "repair-first") == 0 ||
	    strcmp(argv[1], "snapshot-first") == 0) {
		slot = strcmp(argv[1], "snapshot-first") == 0 ? 1 : 0;
		Event[slot].evcode = E_FIXDV; Event[slot].systemname = PHASER;
		Event[slot].date = Now.date + offset;
	}
	if (strcmp(argv[1], "snapshot") == 0 || strcmp(argv[1], "repair-first") == 0 ||
	    strcmp(argv[1], "snapshot-first") == 0) {
		slot = strcmp(argv[1], "repair-first") == 0 ? 1 : 0;
		Event[slot].evcode = E_SNAP;
		Event[slot].date = Now.date + offset;
	}
	if (setjmp(loss) == 0) events(0);
	fprintf(stderr, "{\"lost\":%s,\"date\":%.17g,\"timeLeft\":%.17g,"
	    "\"repairPending\":%s,\"snapshot\":%s,\"draws\":%d}\n",
	    lost == L_NOTIME ? "true" : "false", Now.date, Now.time,
	    damaged(PHASER) ? "true" : "false", Game.snap ? "true" : "false", draws);
	if (lost && lost != L_NOTIME) return 2;
	return 0;
}
