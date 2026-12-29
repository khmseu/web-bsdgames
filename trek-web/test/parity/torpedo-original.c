#include <math.h>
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

static int course, burst, parameter, draw_count;
static double sample;
static const char *draw_stream;
double franf(void) {
	char *end;
	double value;
	draw_count++;
	if (!draw_stream) return sample;
	value = strtod(draw_stream, &end);
	if (end == draw_stream || value < 0 || value >= 1 || (*end && *end != ',')) {
		fprintf(stderr, "Invalid or exhausted random stream\n");
		exit(2);
	}
	draw_stream = *end == ',' ? end + 1 : end;
	return value;
}
int ranf(int limit) { return (int)(franf() * limit); }
unsigned int sleep(unsigned int seconds) { (void)seconds; return 0; }
void skiptonl(int value) { (void)value; }
void undock(int value) { (void)value; fprintf(stderr, "Unexpected undock\n"); exit(2); }
void nova(int x, int y) { (void)x; (void)y; fprintf(stderr, "Unexpected nova\n"); exit(2); }
int testnl(void) { return 1; }
char cgetc(int value) { (void)value; fprintf(stderr, "Unexpected parser read\n"); exit(2); }
int getynpar(const char *prompt) { (void)prompt; return burst > 0; }
int getintpar(const char *prompt) { (void)prompt; return parameter++ ? burst : course; }

int
main(int argc, char **argv)
{
	const char *target;
	int remote, power, docked, damaged_tubes, cloak, shields, i;
	double repair = -1;

	if (argc != 12 && argc != 15) return 2;
	target = argv[1]; remote = atoi(argv[2]); power = atoi(argv[3]);
	Ship.torped = atoi(argv[4]); burst = atoi(argv[5]); course = atoi(argv[6]);
	docked = atoi(argv[7]); damaged_tubes = atoi(argv[8]);
	cloak = atoi(argv[9]); shields = atoi(argv[10]); sample = strtod(argv[11], NULL);
	Ship.ship = ENTERPRISE; Ship.shipname = "Enterprise";
	Ship.quadx = 3; Ship.quady = 3; Ship.sectx = 5; Ship.secty = 5;
	Ship.energy = 5000; Ship.crew = 387; Ship.cond = docked ? DOCKED : GREEN;
	Ship.shldup = shields; Ship.shield = 1500; Ship.cloaked = cloak;
	Param.date = Now.date = argc == 15 ? strtod(argv[12], NULL) : 3200;
	if (argc == 15) draw_stream = argv[14];
	Param.klingpwr = 250; Param.shield = 1500;
	Param.dockfac = 0.5; Game.skill = 1; Now.time = 100;
	Now.klings = remote; Quad[0][0].klings = remote;
	memset(Sect, '.', sizeof(Sect)); Sect[5][5] = ENTERPRISE;
	if (!strcmp(target, "enemy")) {
		Now.klings++; Quad[3][3].klings = Etc.nkling = 1;
		Etc.klingon[0].x = 5; Etc.klingon[0].y = 6;
		Etc.klingon[0].power = power; Etc.klingon[0].dist = 1;
		Sect[5][6] = KLINGON;
	} else if (!strcmp(target, "hole")) {
		Sect[5][6] = HOLE; Quad[3][3].holes = 1;
	} else if (!strcmp(target, "base")) {
		if (docked) return 2;
		Sect[5][6] = BASE; Quad[3][3].bases = Now.bases = 1;
		Etc.starbase.x = 5; Etc.starbase.y = 6;
		Now.base[0].x = 3; Now.base[0].y = 3;
	} else if (!strcmp(target, "system")) {
		Sect[5][6] = INHABIT; Quad[3][3].stars = 1;
		Quad[3][3].qsystemname = 1;
	} else if (strcmp(target, "empty")) return 2;
	if (Now.klings <= 0) return 2;
	Quad[3][3].scanned = 100 * Quad[3][3].klings +
	    10 * Quad[3][3].bases + Quad[3][3].stars;
	Now.resource = 100 * Now.klings;
	if (damaged_tubes) {
		Event[0].evcode = E_FIXDV; Event[0].systemname = TORPED;
		Event[0].date = argc == 15 ? strtod(argv[13], NULL) : 3205;
	}
	Move.free = 1;
	if (setjmp(env) == 0) torped(0);
	for (i = 0; i < MAXEVENTS; i++)
		if (Event[i].evcode == E_FIXDV && Event[i].systemname == TORPED)
			repair = Event[i].date;
	fprintf(stderr, "{\"won\":%s,\"free\":%s,\"torpedoes\":%d,\"repair\":",
	    Move.endgame > 0 ? "true" : "false", Move.free ? "true" : "false", Ship.torped);
	if (repair < 0) fprintf(stderr, "null"); else fprintf(stderr, "%.17g", repair);
	fprintf(stderr, ",\"klingons\":%d,\"killed\":%d,\"timeLeft\":%.17g,"
	    "\"chart\":%d,\"bases\":%d,\"basesDestroyed\":%d,\"stars\":%d,"
	    "\"systemsDestroyed\":%d,\"cell\":\"%c\",\"draws\":%d,\"enemies\":[",
	    Now.klings, Game.killk, Now.time, Quad[3][3].scanned, Quad[3][3].bases,
	    Game.killb, Quad[3][3].stars, Game.killinhab, Sect[5][6], draw_count);
	for (i = 0; i < Etc.nkling; i++) {
		if (i) fputc(',', stderr);
		fprintf(stderr, "{\"x\":%d,\"y\":%d,\"power\":%d}",
		    Etc.klingon[i].x, Etc.klingon[i].y, Etc.klingon[i].power);
	}
	fprintf(stderr, "]}\n");
	return 0;
}
