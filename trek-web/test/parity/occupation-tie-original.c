#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "getpar.h"
#include "trek.h"

static int draws;
double franf(void) { draws++; return 0.5; }
int ranf(int limit) { (void)limit; fprintf(stderr, "Unexpected integer draw\n"); exit(2); }
void snova(int x, int y) { (void)x; (void)y; exit(2); }
void initquad(int value) { (void)value; exit(2); }
void sector(int *x, int *y) { (void)x; (void)y; exit(2); }
void compkldist(int value) { (void)value; exit(2); }
void attack(int value) { (void)value; exit(2); }
void lose(int value) { (void)value; exit(2); }
void win(void) { exit(2); }
void undock(int value) { (void)value; exit(2); }
int getynpar(const char *prompt) { (void)prompt; exit(2); }

int main(int argc, char **argv)
{
	int repair_first, radio_slot, call_slot, i, found = -1;
	double radio_offset, call_offset;

	if (argc != 4 && argc != 5) return 2;
	repair_first = atoi(argv[1]);
	radio_offset = strtod(argv[2], NULL);
	call_offset = strtod(argv[3], NULL);
	radio_slot = repair_first ? 0 : 1;
	call_slot = repair_first ? 1 : 0;
	Ship.shipname = "Enterprise"; Ship.cond = GREEN; Ship.quadx = 3; Ship.quady = 3;
	Ship.sectx = 5; Ship.secty = 5; Ship.energy = 5000; Ship.shield = 1500;
	Ship.reserves = 10; Ship.crew = 387;
	Param.energy = 5000; Param.shield = 1500; Param.reserves = 10;
	Param.eventdly[E_REPRO] = 2;
	Now.date = 3200; Now.time = 10; Now.resource = 10; Now.klings = 1;
	Quad[0][0].stars = 1; Quad[0][0].klings = 1;
	Quad[0][0].qsystemname = Q_DISTRESSED | call_slot;
	Event[radio_slot].evcode = E_FIXDV; Event[radio_slot].systemname = SSRADIO;
	Event[radio_slot].date = Now.date + radio_offset;
	Event[call_slot].evcode = E_ENSLV | E_HIDDEN; Event[call_slot].systemname = 1;
	Event[call_slot].date = Now.date + call_offset;
	Event[call_slot].x = Event[call_slot].y = 0;
	Move.time = 0.1; Move.resting = 1;
	events(0);
	for (i = 0; i < MAXEVENTS; i++)
		if ((Event[i].evcode & E_EVENT) == E_ENSLV ||
		    (Event[i].evcode & E_EVENT) == E_REPRO) {
			found = i;
			break;
		}
	if (found < 0) { fprintf(stderr, "Missing distress event\n"); return 2; }
	fprintf(stderr, "{\"date\":%.17g,\"timeLeft\":%.17g,\"radioPending\":%s,"
	    "\"occupied\":%s,\"hidden\":%s,\"eventSlot\":%d,\"systemSlot\":%d,"
	    "\"nextAt\":%.17g,\"draws\":%d",
	    Now.date, Now.time, damaged(SSRADIO) ? "true" : "false",
	    (Event[found].evcode & E_EVENT) == E_REPRO ? "true" : "false",
	    Event[found].evcode & E_HIDDEN ? "true" : "false", found,
	    Quad[0][0].qsystemname & Q_SYSTEM, Event[found].date, draws);
	if (argc == 5) {
		const char *name;
		if (strcmp(argv[4], "followup") ||
		    (Event[found].evcode & E_EVENT) != E_REPRO ||
		    (Quad[0][0].qsystemname & Q_SYSTEM) == found)
			return 2;
		schedule(E_FIXDV, 1, 0, 0, PHASER);
		name = systemname(&Quad[0][0]);
		if (name == NULL) return 2;
		kills(0, 0, 0);
		fprintf(stderr, ",\"followup\":{\"name\":\"%s\",\"repairPending\":%s,"
		    "\"reproductionPending\":%s,\"systemCleared\":%s}", name,
		    damaged(PHASER) ? "true" : "false",
		    (Event[found].evcode & E_EVENT) == E_REPRO ? "true" : "false",
		    Quad[0][0].qsystemname == 0 ? "true" : "false");
	}
	fputs("}\n", stderr);
	return 0;
}
