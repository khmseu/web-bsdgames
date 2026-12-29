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
const struct cvntab Lentab[] = {
	{ "s", "hort", NULL, 0 }, { "m", "edium", NULL, 0 },
	{ "l", "ong", NULL, 0 }, { NULL, NULL, NULL, 0 }
};

static const char *draws;
static int draw_count, remote_hostile;
static int scan_response = -1;

static double
next_draw(void)
{
	char *end;
	double value;

	if (*draws == '\0') {
		fprintf(stderr, "Random stream exhausted after %d draws\n", draw_count);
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
	return value;
}

int ranf(int limit) { return (int)(next_draw() * limit); }
double franf(void) { return next_draw(); }
unsigned int sleep(unsigned int seconds) { (void)seconds; return 0; }
void skiptonl(int value) { (void)value; }
void shield(int value) { (void)value; fprintf(stderr, "Unexpected shield prompt\n"); exit(2); }
int testnl(void) { return scan_response < 0; }
int getynpar(const char *prompt) {
	(void)prompt;
	if (scan_response < 0) {
		fprintf(stderr, "Unexpected yes/no prompt\n");
		exit(2);
	}
	return scan_response;
}

static void
setup_fixture(void)
{
	int x, y;

	memset(Sect, '.', sizeof(Sect));
	Sect[5][5] = ENTERPRISE;
	Sect[5][4] = BASE;
	Ship.ship = ENTERPRISE;
	Ship.shipname = "Enterprise";
	Ship.cond = GREEN;
	Ship.quadx = 3;
	Ship.quady = 3;
	Ship.sectx = 5;
	Ship.secty = 5;
	Ship.energy = 3200;
	Ship.torped = 4;
	Ship.shield = 1000;
	Ship.shldup = 1;
	Ship.crew = 300;
	Ship.brigfree = 350;
	Ship.reserves = 5;
	Ship.warp = 5;
	Ship.warp2 = 25;
	Ship.warp3 = 125;
	Param.energy = 5000;
	Param.torped = 10;
	Param.shield = 1500;
	Param.crew = 387;
	Param.brigfree = 400;
	Param.reserves = 10;
	Param.dockfac = 0.5;
	Param.date = 3200;
	Param.klingpwr = 250;
	Game.skill = 1;
	Game.length = 1;
	Now.date = 3200;
	Now.time = 10;
	Now.resource = 10;
	Now.klings = 1;
	Now.bases = 1;
	Now.base[0].x = 3;
	Now.base[0].y = 3;
	for (x = 0; x < NQUADS; x++)
		for (y = 0; y < NQUADS; y++)
			Quad[x][y].scanned = -1;
	Quad[3][3].bases = 1;
	Quad[0][0].klings = 1;
	if (remote_hostile) {
		Quad[3][3].bases = 0;
		Quad[4][4].bases = 1;
		Quad[4][4].klings = 1;
		Now.base[0].x = Now.base[0].y = 4;
		Now.klings = 2;
		Sect[5][4] = EMPTY;
	}
	Etc.statreport = 1;
	Etc.starbase.x = 5;
	Etc.starbase.y = 4;
	Event[0].evcode = E_FIXDV;
	Event[0].systemname = PHASER;
	Event[0].date = 3201;
}

static void
print_state(void)
{
	double phasers = 0;
	char repair_date[32] = "null";
	int i, x, y;

	for (i = 0; i < MAXEVENTS; i++)
		if (Event[i].evcode == E_FIXDV && Event[i].systemname == PHASER)
			phasers = Event[i].date;
	if (phasers)
		snprintf(repair_date, sizeof(repair_date), "%.17g", phasers);
	printf("@@STATE {\"quadrant\":[%d,%d],\"sector\":[%d,%d],"
	    "\"ship\":\"%s\",\"warp\":%.17g,\"energy\":%d,\"torpedoes\":%d,\"shields\":%d,"
	    "\"shieldsUp\":%s,\"docked\":%s,\"crew\":%d,\"brigSpace\":%d,"
	    "\"captivesDelivered\":%d,\"helpCalls\":%d,\"casualties\":%d,"
	    "\"stardate\":%.17g,\"timeLeft\":%.17g,\"phaserRepairAt\":%s,"
	    "\"shipCell\":\"%c\",\"lost\":%s,\"draws\":%d,\"showScanStatus\":%s,\"chart\":[",
	    Ship.quadx, Ship.quady, Ship.sectx, Ship.secty,
	    Ship.ship == QUEENE ? "fairie" : "enterprise", Ship.warp,
	    Ship.energy, Ship.torped, Ship.shield,
	    Ship.shldup ? "true" : "false", Ship.cond == DOCKED ? "true" : "false",
	    Ship.crew, Ship.brigfree, Game.captives, Game.helps, Game.deaths,
	    Now.date, Now.time, repair_date,
	    Sect[Ship.sectx][Ship.secty] == QUEENE ? ENTERPRISE : Sect[Ship.sectx][Ship.secty],
	    Move.endgame < 0 ? "true" : "false", draw_count, Etc.statreport ? "true" : "false");
	for (x = 0; x < NQUADS; x++)
		for (y = 0; y < NQUADS; y++) {
			if (x || y)
				putchar(',');
			if (Quad[x][y].scanned < 0)
				printf("null");
			else
				printf("%d", Quad[x][y].scanned);
		}
	printf("],\"sectors\":[");
	for (x = 0; x < NSECTS; x++) {
		if (x) putchar(',');
		putchar('"');
		for (y = 0; y < NSECTS; y++)
			putchar(Sect[x][y] == QUEENE ? ENTERPRISE : Sect[x][y]);
		putchar('"');
	}
	printf("],\"enemies\":[");
	for (i = 0; i < Etc.nkling; i++) {
		if (i) putchar(',');
		printf("{\"x\":%d,\"y\":%d,\"power\":%d}",
		    Etc.klingon[i].x, Etc.klingon[i].y, Etc.klingon[i].power);
	}
	printf("]}\n");
}

int
main(int argc, char **argv)
{
	int i;

	if (argc < 3) {
		fprintf(stderr, "Expected random draws and commands\n");
		return 2;
	}
	draws = argv[1];
	remote_hostile = argc > 3 && strcmp(argv[2], "--remote-hostile") == 0;
	setup_fixture();
	for (i = remote_hostile ? 3 : 2; i < argc; i++) {
		Move.free = 1;
		Move.time = 0;
		Move.endgame = 0;
		scan_response = -1;
		printf("@@BEGIN %d\n", i - (remote_hostile ? 3 : 2));
		if (setjmp(env) == 0) {
			if (strcmp(argv[i], "dock") == 0)
				dock(0);
			else if (strcmp(argv[i], "undock") == 0)
				undock(0);
			else if (strcmp(argv[i], "help") == 0)
				help(0);
			else if (strcmp(argv[i], "abandon") == 0)
				abandon(0);
			else if (strcmp(argv[i], "status") == 0)
				srscan(-1);
			else if (strcmp(argv[i], "lrscan") == 0)
				lrscan(0);
			else if (strcmp(argv[i], "srscan") == 0)
				srscan(0);
			else if (strcmp(argv[i], "srscan yes") == 0) {
				scan_response = 1;
				srscan(0);
			} else if (strcmp(argv[i], "srscan no") == 0) {
				scan_response = 0;
				srscan(0);
			}
			else {
				fprintf(stderr, "Unsupported command: %s\n", argv[i]);
				return 2;
			}
		}
		print_state();
		printf("@@END\n");
		if (Move.endgame)
			break;
	}
	return 0;
}
