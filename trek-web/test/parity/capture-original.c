#include <errno.h>
#include <setjmp.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "getpar.h"
#include "trek.h"

jmp_buf env;
const struct cvntab Skitab[] = {
	{ "n", "ovice", NULL, 0 }, { "f", "air", NULL, 0 },
	{ "g", "ood", NULL, 0 }, { "e", "xpert", NULL, 0 },
	{ "c", "ommodore", NULL, 0 }, { "i", "mpossible", NULL, 0 },
	{ NULL, NULL, NULL, 0 }
};

static const char *draws;
static int draw_count;

int
ranf(int limit)
{
	char *end;
	double value;

	if (*draws == '\0') {
		fprintf(stderr, "Random stream exhausted\n");
		exit(2);
	}
	errno = 0;
	value = strtod(draws, &end);
	if (errno || end == draws || value < 0 || value >= 1 ||
	    (*end != ',' && *end != '\0')) {
		fprintf(stderr, "Invalid random draw\n");
		exit(2);
	}
	draws = *end == ',' ? end + 1 : end;
	draw_count++;
	return (int)(value * limit);
}

double franf(void) { fprintf(stderr, "Unexpected floating random draw\n"); exit(2); }
unsigned int sleep(unsigned int seconds) { (void)seconds; return 0; }
void skiptonl(int value) { (void)value; }
void undock(int value) { (void)value; fprintf(stderr, "Unexpected undock\n"); exit(2); }

int
main(int argc, char **argv)
{
	const int xs[] = {4, 5, 8}, ys[] = {5, 7, 5}, powers[] = {50, 100, 250};
	int cloak, radio, local, remote, energy, brig, i;

	if (argc != 8)
		return 2;
	cloak = atoi(argv[1]);
	radio = atoi(argv[2]);
	local = atoi(argv[3]);
	remote = atoi(argv[4]);
	energy = atoi(argv[5]);
	brig = atoi(argv[6]);
	draws = argv[7];
	if (local < 0 || local > 3 || remote < 0 || remote > 1 || local + remote == 0)
		return 2;
	Ship.ship = ENTERPRISE;
	Ship.shipname = "Enterprise";
	Ship.quadx = 3;
	Ship.quady = 3;
	Ship.sectx = 5;
	Ship.secty = 5;
	Ship.energy = energy;
	Ship.crew = 387;
	Ship.brigfree = brig;
	Ship.cloaked = cloak;
	Param.date = Now.date = 3200;
	Param.klingpwr = 250;
	Param.klingcrew = 200;
	Param.srndrprob = 0.0035;
	Game.skill = 1;
	Now.klings = local + remote;
	Now.time = 100;
	Now.resource = 100 * Now.klings;
	Quad[3][3].klings = local;
	Quad[3][3].scanned = 100 * local;
	Quad[0][0].klings = remote;
	Etc.nkling = local;
	memset(Sect, '.', sizeof(Sect));
	Sect[5][5] = ENTERPRISE;
	for (i = 0; i < local; i++) {
		Etc.klingon[i].x = xs[i];
		Etc.klingon[i].y = ys[i];
		Etc.klingon[i].power = powers[i];
		Sect[xs[i]][ys[i]] = KLINGON;
	}
	if (radio) {
		Event[0].evcode = E_FIXDV;
		Event[0].systemname = SSRADIO;
		Event[0].date = 3201;
	}
	Move.free = 1;
	if (setjmp(env) == 0)
		capture(0);
	fprintf(stderr, "{\"won\":%s,\"free\":%s,\"time\":%.17g,"
	    "\"klingons\":%d,\"killed\":%d,\"brig\":%d,\"timeLeft\":%.17g,"
	    "\"chart\":%d,\"draws\":%d,\"enemies\":[",
	    Move.endgame > 0 ? "true" : "false", Move.free ? "true" : "false",
	    Move.time, Now.klings, Game.killk, Ship.brigfree, Now.time,
	    Quad[3][3].scanned, draw_count);
	for (i = 0; i < Etc.nkling; i++) {
		if (i)
			fputc(',', stderr);
		fprintf(stderr, "{\"x\":%d,\"y\":%d,\"power\":%d}",
		    Etc.klingon[i].x, Etc.klingon[i].y, Etc.klingon[i].power);
	}
	fprintf(stderr, "]}\n");
	return 0;
}
