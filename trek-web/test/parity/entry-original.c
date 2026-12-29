#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

#include "getpar.h"
#include "trek.h"

static uint32_t state = 7;
static int draws, answer, prompts;

int
ranf(int limit)
{
	state = state * UINT32_C(1664525) + UINT32_C(1013904223);
	draws++;
	return (int)((state / 4294967296.0) * limit);
}
int getynpar(const char *prompt) { prompts++; printf("PROMPT %s\n", prompt); return answer; }
int testnl(void) { exit(2); }
const struct cvntab *getcodpar(const char *prompt, const struct cvntab *table)
	{ (void)prompt; (void)table; exit(2); }
void out(int device) { (void)device; exit(2); }

int
main(int argc, char **argv)
{
	int enemies, suppress, shields_up, damage, x, y;
	if (argc != 6) return 2;
	enemies = atoi(argv[1]); suppress = atoi(argv[2]); shields_up = atoi(argv[3]);
	answer = atoi(argv[4]); damage = atoi(argv[5]);
	Ship.ship = ENTERPRISE; Ship.shipname = "Enterprise"; Ship.cond = GREEN;
	Ship.quadx = 3; Ship.quady = 3; Ship.sectx = 5; Ship.secty = 5;
	Ship.energy = 5000; Ship.shldup = shields_up;
	Param.klingpwr = 250; Param.shupengy = 40;
	Quad[3][3].stars = 3; Quad[3][3].holes = 1; Quad[3][3].bases = 1;
	Quad[3][3].klings = enemies; Quad[3][3].qsystemname = 1;
	if (damage & 1) { Event[0].evcode = E_FIXDV; Event[0].systemname = COMPUTER; }
	if (damage & 2) { Event[1].evcode = E_FIXDV; Event[1].systemname = SRSCAN; }
	if (damage & 4) { Event[2].evcode = E_FIXDV; Event[2].systemname = SHIELD; }
	Move.free = 1;
	initquad(suppress);
	fprintf(stderr, "{\"energy\":%d,\"shieldsUp\":%s,\"free\":%s,\"changing\":%s,"
	    "\"prompts\":%d,\"draws\":%d,\"sectors\":[",
	    Ship.energy, Ship.shldup ? "true" : "false", Move.free ? "true" : "false",
	    Move.shldchg ? "true" : "false", prompts, draws);
	for (x = 0; x < NSECTS; x++) {
		if (x) fputc(',', stderr);
		fputc('"', stderr);
		for (y = 0; y < NSECTS; y++) fputc(Sect[x][y], stderr);
		fputc('"', stderr);
	}
	fprintf(stderr, "],\"enemies\":[");
	for (x = 0; x < Etc.nkling; x++)
		fprintf(stderr, "%s{\"x\":%d,\"y\":%d,\"power\":%d}", x ? "," : "",
		    Etc.klingon[x].x, Etc.klingon[x].y, Etc.klingon[x].power);
	fputs("]}\n", stderr);
	return 0;
}
