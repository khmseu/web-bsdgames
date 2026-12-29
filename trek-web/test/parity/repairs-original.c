#include <stdio.h>
#include <stdlib.h>

#include "getpar.h"
#include "trek.h"

int ranf(int limit) { (void)limit; fprintf(stderr, "Unexpected random draw\n"); exit(2); }
double franf(void) { fprintf(stderr, "Unexpected random draw\n"); exit(2); }
void snova(int x, int y) { (void)x; (void)y; exit(2); }
void initquad(int value) { (void)value; exit(2); }
void killb(int x, int y) { (void)x; (void)y; exit(2); }
void sector(int *x, int *y) { (void)x; (void)y; exit(2); }
void compkldist(int value) { (void)value; exit(2); }
void attack(int value) { (void)value; exit(2); }
void lose(int value) { (void)value; exit(2); }
int dumpssradio(void) { return 0; }
int getynpar(const char *prompt) { (void)prompt; exit(2); }

int
main(int argc, char **argv)
{
	int first, second, i;
	double offset;

	if (argc != 4 && argc != 7) return 2;
	first = atoi(argv[1]); second = atoi(argv[2]); offset = strtod(argv[3], NULL);
	if (first < 0 || first >= 14 || second < 0 || second >= 14 || first == second)
		return 2;
	Ship.shipname = "Enterprise"; Ship.cond = GREEN; Ship.energy = 5000;
	Ship.shield = 1500; Ship.reserves = 5; Ship.crew = 387;
	Param.energy = 5000; Param.shield = 1500; Param.reserves = 10;
	Now.date = argc == 7 ? strtod(argv[5], NULL) : 3200;
	Now.time = 10; Now.resource = 10; Now.klings = 1;
	Move.time = argc == 7 ? strtod(argv[6], NULL) : 0.1; Move.resting = 1;
	Event[0].evcode = E_FIXDV; Event[0].systemname = first;
	Event[0].date = argc == 7 ? offset : Now.date + offset;
	Event[1].evcode = E_FIXDV; Event[1].systemname = second;
	Event[1].date = argc == 7 ? strtod(argv[4], NULL) : Now.date + offset;
	events(0);
	fprintf(stderr, "{\"date\":%.17g,\"timeLeft\":%.17g,\"reserves\":%.17g,"
	    "\"navigationUncalibrated\":%s,\"pending\":[", Now.date, Now.time,
	    Ship.reserves, Ship.sinsbad ? "true" : "false");
	for (i = 0; i < 14; i++)
		fprintf(stderr, "%s%s", i ? "," : "", damaged(i) ? "true" : "false");
	fprintf(stderr, "]}\n");
	return 0;
}
