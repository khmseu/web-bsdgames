#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "trek.h"

static int draws;
int
ranf(int limit)
{
	static const int limits[] = {100, 75, 3, 3};
	static const int values[] = {0, 0, 1, 1};
	if (draws >= 4 || limit != limits[draws]) exit(2);
	return values[draws++];
}

int
main(int argc, char **argv)
{
	int holes, scanner_damaged;
	if (argc != 3) return 2;
	holes = atoi(argv[1]); scanner_damaged = atoi(argv[2]);
	Ship.quadx = 3; Ship.quady = 3; Ship.sectx = 5; Ship.secty = 5;
	Param.klingpwr = 250; Param.moveprob[0] = 45; Param.movefac[0] = 0.09;
	Quad[3][3].klings = 1; Quad[3][3].scanned = 100;
	Quad[2][3].stars = 9; Quad[2][3].holes = holes; Quad[2][3].scanned = 9;
	Etc.nkling = 1;
	Etc.klingon[0].x = 0; Etc.klingon[0].y = 5; Etc.klingon[0].power = 250;
	Etc.klingon[0].dist = Etc.klingon[0].avgdist = 5;
	memset(Sect, '.', sizeof(Sect)); Sect[5][5] = ENTERPRISE; Sect[0][5] = KLINGON;
	if (scanner_damaged) {
		Event[0].evcode = E_FIXDV; Event[0].systemname = SRSCAN;
	}
	Move.newquad = 0;
	klmove(0);
	fprintf(stderr, "{\"local\":%d,\"target\":%d,\"enemies\":%d,"
	    "\"localChart\":%d,\"targetChart\":%d,\"draws\":%d}\n",
	    Quad[3][3].klings, Quad[2][3].klings, Etc.nkling,
	    Quad[3][3].scanned, Quad[2][3].scanned, draws);
	return 0;
}
