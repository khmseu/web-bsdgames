#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "getpar.h"
#include "trek.h"

static uint32_t state;
static int length_index, skill_index, initializations, scans, attacks;
static char order[4];

double
franf(void)
{
	state = state * UINT32_C(1664525) + UINT32_C(1013904223);
	return state / 4294967296.0;
}

int ranf(int limit) { return limit <= 0 ? 0 : (int)(franf() * limit); }
const struct cvntab *
getcodpar(const char *prompt, const struct cvntab *table)
{
	if (!strcmp(prompt, "What length game")) return &table[length_index];
	if (!strcmp(prompt, "What skill game")) return &table[skill_index];
	exit(2);
}
void getstrpar(const char *prompt, char *value, int max, const char *terminators)
{
	(void)prompt; (void)max; (void)terminators;
	strcpy(value, "audit");
}
int restartgame(void) { exit(2); }
void initquad(int flag) { if (flag) exit(2); order[initializations++ + scans + attacks] = 'I'; }
void srscan(int flag) { if (flag != 1) exit(2); order[initializations + scans++ + attacks] = 'S'; }
void attack(int flag) { if (flag) exit(2); order[initializations + scans + attacks++] = 'A'; }

int
main(int argc, char **argv)
{
	int x, y, klingons = 0, bases = 0, systems = 0, valid = 1;
	if (argc != 4) return 2;
	length_index = atoi(argv[1]); skill_index = atoi(argv[2]);
	if (length_index < 0 || length_index > 2 || skill_index < 0 || skill_index > 5) return 2;
	state = (uint32_t)strtoul(argv[3], NULL, 10);
	setup();
	for (x = 0; x < NQUADS; x++)
		for (y = 0; y < NQUADS; y++) {
			struct quad *q = &Quad[x][y];
			klingons += q->klings; bases += q->bases; systems += q->qsystemname != 0;
			if (q->stars < 1 || q->stars > 9 || q->holes < 0 ||
			    q->holes > (q->stars >= 5 ? 1 : 2) ||
			    q->klings < 0 || q->klings > MAXKLQUAD ||
			    q->bases < 0 || q->bases > 1 || (q->bases && q->scanned != 1001))
				valid = 0;
		}
	fprintf(stderr, "{\"bases\":%d,\"klingons\":%d,\"date\":%.17g,\"time\":%.17g,"
	    "\"energy\":%d,\"shields\":%d,\"torpedoes\":%d,\"crew\":%d,"
	    "\"brig\":%d,\"reserves\":%.17g,\"power\":%d,\"shieldsUp\":%s,"
	    "\"free\":%s,\"order\":\"%s\",\"galaxyKlingons\":%d,\"galaxyBases\":%d,"
	    "\"systems\":%d,\"validGalaxy\":%s,\"start\":[%d,%d],\"locations\":[",
	    Now.bases, Now.klings, Now.date, Now.time, Ship.energy, Ship.shield,
	    Ship.torped, Ship.crew, Ship.brigfree, Ship.reserves, Param.klingpwr,
	    Ship.shldup ? "true" : "false", Move.free ? "true" : "false", order,
	    klingons, bases, systems, valid ? "true" : "false", Ship.quadx, Ship.quady);
	for (int i = 0; i < Now.bases; i++)
		fprintf(stderr, "%s[%d,%d]", i ? "," : "", Now.base[i].x, Now.base[i].y);
	fputs("]}\n", stderr);
	return 0;
}
