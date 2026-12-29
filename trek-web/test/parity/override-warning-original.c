#include <setjmp.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "getpar.h"
#include "trek.h"

static jmp_buf outcome;
static int draws, prompts, answers[2], loss;
static const double values[] = { 0.5, 0.25, 0.99 };

double franf(void)
{
	if (draws >= 3) { fprintf(stderr, "Unexpected random draw\n"); exit(2); }
	return values[draws++];
}
int ranf(int limit) { return (int)(franf() * limit); }
int getynpar(const char *prompt)
{
	printf("PROMPT %s\n", prompt);
	if (prompts >= 2) { fprintf(stderr, "Unexpected prompt\n"); exit(2); }
	return answers[prompts++];
}
int getcodi(int *course, double *distance) { (void)course; (void)distance; exit(2); }
unsigned int sleep(unsigned int seconds) { (void)seconds; return 0; }
void lose(int reason) { loss = reason; longjmp(outcome, 1); }
void out(int device) { (void)device; fprintf(stderr, "Unexpected damaged device\n"); exit(2); }
void damage(int device, double duration) { (void)device; (void)duration; exit(2); }
void dumpme(int flag) { (void)flag; exit(2); }
void ram(int x, int y) { (void)x; (void)y; exit(2); }
void attack(int value) { (void)value; }
void compkldist(int value) { (void)value; }
void killd(int x, int y, int notify) { (void)x; (void)y; (void)notify; }
void initquad(int value)
{
	(void)value;
	memset(Sect, '.', sizeof(Sect));
	Etc.nkling = 0;
}

int main(int argc, char **argv)
{
	if (argc != 5) return 2;
	Ship.ship = ENTERPRISE; Ship.shipname = "Enterprise"; Ship.cond = GREEN;
	Ship.quadx = Ship.quady = 3; Ship.sectx = 5; Ship.secty = 8;
	Ship.crew = 387; Ship.reserves = 10; Ship.energy = atoi(argv[1]);
	Now.date = 3200; Now.time = strtod(argv[2], NULL); Now.klings = 1;
	Param.warptime = 10;
	Quad[3][3].stars = -1;
	memset(Sect, '.', sizeof(Sect)); Sect[5][8] = ENTERPRISE;
	Event[0].evcode = E_LRTB; Event[0].date = 3300;
	Now.eventptr[E_LRTB] = &Event[0];
	answers[0] = atoi(argv[3]); answers[1] = atoi(argv[4]);
	if (!setjmp(outcome)) checkcond();
	fprintf(stderr, "{\"loss\":%d,\"quadrant\":[%d,%d],\"sector\":[%d,%d],"
	    "\"energy\":%d,\"warp\":%.17g,\"draws\":%d,\"prompts\":%d}\n",
	    loss, Ship.quadx, Ship.quady, Ship.sectx, Ship.secty,
	    Ship.energy, Ship.warp, draws, prompts);
	return 0;
}
