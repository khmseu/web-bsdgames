#include <stdio.h>
#include <stdlib.h>

#include "getpar.h"
#include "trek.h"

static int draws;
double franf(void) { return draws++ < 2 ? 0 : 0.5; }
int ranf(int limit) { return (int)(franf() * limit); }
unsigned int sleep(unsigned int seconds) { (void)seconds; return 0; }
void initquad(int value) { (void)value; exit(2); }
void killb(int x, int y) { (void)x; (void)y; exit(2); }
void killd(int x, int y, int notify) { (void)x; (void)y; (void)notify; }
void sector(int *x, int *y) { (void)x; (void)y; exit(2); }
void compkldist(int value) { (void)value; exit(2); }
void attack(int value) { (void)value; exit(2); }
void lose(int value) { (void)value; exit(2); }
void win(void) { exit(2); }
int dumpssradio(void) { return 0; }
int getynpar(const char *prompt) { (void)prompt; exit(2); }

int
main(int argc, char **argv)
{
	int repair_first, radio_slot, supernova_slot;
	double radio_offset, supernova_offset;

	if (argc != 4) return 2;
	repair_first = atoi(argv[1]);
	radio_offset = strtod(argv[2], NULL);
	supernova_offset = strtod(argv[3], NULL);
	radio_slot = repair_first ? 0 : 1;
	supernova_slot = repair_first ? 1 : 0;
	Ship.shipname = "Enterprise"; Ship.cond = GREEN; Ship.quadx = 3; Ship.quady = 3;
	Ship.sectx = 5; Ship.secty = 5; Ship.energy = 5000; Ship.shield = 1500;
	Ship.reserves = 10; Ship.crew = 387;
	Param.energy = 5000; Param.shield = 1500; Param.reserves = 10;
	Param.time = 10; Param.eventdly[E_SNOVA] = 1;
	Now.date = 3200; Now.time = 10; Now.resource = 10; Now.klings = 1;
	Quad[0][0].stars = 1; Quad[0][0].scanned = -1;
	Quad[7][7].klings = 1;
	Event[radio_slot].evcode = E_FIXDV; Event[radio_slot].systemname = SSRADIO;
	Event[radio_slot].date = Now.date + radio_offset;
	Event[supernova_slot].evcode = E_SNOVA;
	Event[supernova_slot].date = Now.date + supernova_offset;
	Move.time = 0.1; Move.resting = 1;
	events(0);
	fprintf(stderr, "{\"date\":%.17g,\"timeLeft\":%.17g,\"stars\":%d,\"chart\":",
	    Now.date, Now.time, Quad[0][0].stars);
	if (Quad[0][0].scanned < 0) fprintf(stderr, "null");
	else fprintf(stderr, "%d", Quad[0][0].scanned);
	fprintf(stderr, ",\"radioPending\":%s,\"draws\":%d}\n",
	    damaged(SSRADIO) ? "true" : "false", draws);
	return 0;
}
