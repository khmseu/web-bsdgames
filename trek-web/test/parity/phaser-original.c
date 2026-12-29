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

static int manual, input_mode, fallback_manual, units, course, parameter, draw_count, loss_reason;
static double spread, sample;
static int bank_count, bank_units[NBANKS], bank_courses[NBANKS];
static double bank_spreads[NBANKS];
int ranf(int limit) {
	if (input_mode >= 4 && limit == 12) { draw_count++; return 6; }
	fprintf(stderr, "Unexpected integer draw\n"); exit(2);
}
double franf(void) { draw_count++; return sample; }
unsigned int sleep(unsigned int seconds) { (void)seconds; return 0; }
void skiptonl(int value) { (void)value; }
void undock(int value) { (void)value; fprintf(stderr, "Unexpected undock\n"); exit(2); }
void klmove(int value) { (void)value; }
void damage(int device, double duration) { (void)device; (void)duration; fprintf(stderr, "Unexpected damage\n"); exit(2); }
void lose(int reason) { loss_reason = reason; longjmp(env, 1); }
int testnl(void) { return 0; }
const struct cvntab *getcodpar(const char *prompt, const struct cvntab *table)
	{ (void)prompt; return &table[manual ? 0 : 1]; }
int getintpar(const char *prompt) {
	static const int retry[] = {30, 90, 80, 0};
	int index;
	(void)prompt;
	if (input_mode == 2 || input_mode == 4) {
		if (parameter >= (int)(sizeof retry / sizeof retry[0])) {
			fprintf(stderr, "Unexpected retry input\n");
			exit(2);
		}
		return retry[parameter++];
	}
	if (input_mode == 3 || input_mode == 5) return 0;
	if (!manual && !fallback_manual) return units;
	index = parameter / 2;
	if (parameter++ % 2 == 0)
		return index < bank_count ? bank_units[index] : 0;
	return bank_courses[index];
}
double getfltpar(const char *prompt) {
	(void)prompt;
	return input_mode == 2 || input_mode == 4 ? 0 : bank_spreads[(parameter - 1) / 2];
}

int
main(int argc, char **argv)
{
	const int xs[] = {4, 5, 8}, ys[] = {5, 7, 5}, powers[] = {50, 100, 250};
	int local, remote, scanner, docked, damaged_phaser, shields, cloak, i;

	if (argc < 13 || (argc - 13) % 3 || argc > 13 + NBANKS * 3) return 2;
	input_mode = atoi(argv[1]); manual = input_mode != 0;
	if (input_mode < 0 || input_mode > 5) return 2;
	local = atoi(argv[2]); remote = atoi(argv[3]);
	units = atoi(argv[4]); course = atoi(argv[5]); spread = strtod(argv[6], NULL);
	sample = strtod(argv[7], NULL); scanner = atoi(argv[8]); docked = atoi(argv[9]);
	damaged_phaser = atoi(argv[10]); shields = atoi(argv[11]); cloak = atoi(argv[12]);
	fallback_manual = !manual && (damaged_phaser & 2);
	bank_count = (argc - 13) / 3;
	if (bank_count == 0) {
		bank_count = 1; bank_units[0] = units;
		bank_courses[0] = course; bank_spreads[0] = spread;
	} else {
		for (i = 0; i < bank_count; i++) {
			bank_units[i] = atoi(argv[13 + i * 3]);
			bank_courses[i] = atoi(argv[14 + i * 3]);
			bank_spreads[i] = strtod(argv[15 + i * 3], NULL);
		}
	}
	if (local < 0 || local > 3 || remote < 0 || remote > 1 || local + remote == 0)
		return 2;
	Ship.ship = ENTERPRISE; Ship.shipname = "Enterprise";
	Ship.quadx = 3; Ship.quady = 3; Ship.sectx = 5; Ship.secty = 5;
	Ship.energy = input_mode >= 2 ? 100 : 5000; Ship.crew = 387; Ship.cond = docked ? DOCKED : GREEN;
	Ship.shldup = shields; Ship.cloaked = cloak;
	Param.date = Now.date = 3200; Param.klingpwr = 250;
	Param.hitfac = 0.5; Param.phasfac = 0.8;
	Game.skill = 1; Now.klings = local + remote; Now.time = 100;
	Now.resource = 100 * Now.klings;
	Quad[3][3].klings = local; Quad[3][3].scanned = 100 * local;
	Quad[0][0].klings = remote; Etc.nkling = local;
	memset(Sect, '.', sizeof(Sect)); Sect[5][5] = ENTERPRISE;
	for (i = 0; i < local; i++) {
		Etc.klingon[i].x = xs[i]; Etc.klingon[i].y = ys[i];
		Etc.klingon[i].power = powers[i];
		Etc.klingon[i].dist = hypot(xs[i] - 5, ys[i] - 5);
		Etc.klingon[i].avgdist = Etc.klingon[i].dist;
		Sect[xs[i]][ys[i]] = KLINGON;
	}
	if (scanner) { Event[0].evcode = E_FIXDV; Event[0].systemname = SRSCAN; }
	if (damaged_phaser & 1) { Event[1].evcode = E_FIXDV; Event[1].systemname = PHASER; }
	if (damaged_phaser & 2) { Event[2].evcode = E_FIXDV; Event[2].systemname = COMPUTER; }
	Move.free = 1;
	if (setjmp(env) == 0) {
		phaser(0);
		if (input_mode >= 4) attack(0);
	}
	fprintf(stderr, "{\"won\":%s,\"free\":%s,\"energy\":%d,\"klingons\":%d,"
	    "\"killed\":%d,\"timeLeft\":%.17g,\"chart\":%d,\"draws\":%d",
	    Move.endgame > 0 ? "true" : "false", Move.free ? "true" : "false",
	    Ship.energy, Now.klings, Game.killk, Now.time, Quad[3][3].scanned, draw_count);
	if (input_mode >= 4) fprintf(stderr, ",\"loss\":%d", loss_reason);
	fprintf(stderr, ",\"enemies\":[");
	for (i = 0; i < Etc.nkling; i++) {
		if (i) fputc(',', stderr);
		fprintf(stderr, "{\"x\":%d,\"y\":%d,\"power\":%d}",
		    Etc.klingon[i].x, Etc.klingon[i].y, Etc.klingon[i].power);
	}
	fprintf(stderr, "]}\n");
	return 0;
}
