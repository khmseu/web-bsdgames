#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "getpar.h"
#include "trek.h"

static const double values[] = { 0.55, 0.55, 0.5, 0.5, 0.2, 0.5, 0.2, 0.6, 0.6, 0.1, 0.1, 0.8, 0.8 };
static int draws, shield_answer;
double franf(void) {
	if (draws >= (int)(sizeof(values) / sizeof(values[0]))) {
		fprintf(stderr, "Unexpected random draw\n");
		exit(2);
	}
	return values[draws++];
}
int ranf(int limit) { return (int)(franf() * limit); }
unsigned int sleep(unsigned int seconds) { (void)seconds; return 0; }
int getcodi(int *course, double *distance) { (void)course; (void)distance; exit(2); }
int getynpar(const char *prompt) { printf("PROMPT %s\n", prompt); return shield_answer; }
int testnl(void) { exit(2); }
const struct cvntab *getcodpar(const char *prompt, const struct cvntab *table)
	{ (void)prompt; (void)table; exit(2); }
void checkcond(void) {}
void attack(int value) { (void)value; }
void ram(int x, int y) { (void)x; (void)y; exit(2); }
void damage(int device, double duration) { (void)device; (void)duration; exit(2); }
void snova(int x, int y) { (void)x; (void)y; exit(2); }
void lose(int reason) { (void)reason; exit(2); }
void win(void) { exit(2); }
void undock(int value) { (void)value; exit(2); }
int dumpssradio(void) { return 0; }

int
main(int argc, char **argv)
{
	double offset;
	int x, y, base_event, start_event, issue_event, occupy_event, reproduce, hidden, local_event, tractor_event, barrier;

	if (argc != 5) return 2;
	offset = strtod(argv[1], NULL);
	local_event = !strcmp(argv[2], "local");
	tractor_event = !strcmp(argv[2], "tractor");
	hidden = !strcmp(argv[2], "start-hidden") || !strcmp(argv[2], "issue-hidden") ||
	    !strcmp(argv[2], "occupy-hidden") || !strcmp(argv[2], "reproduce-hidden");
	start_event = !strcmp(argv[2], "start") || !strcmp(argv[2], "start-hidden");
	issue_event = !strcmp(argv[2], "issue") || !strcmp(argv[2], "issue-hidden");
	reproduce = !strcmp(argv[2], "reproduce") || !strcmp(argv[2], "reproduce-hidden");
	occupy_event = !strcmp(argv[2], "occupy") || !strcmp(argv[2], "occupy-hidden") || reproduce;
	base_event = !strcmp(argv[2], "base") || local_event || start_event;
	if (!base_event && !tractor_event && !issue_event && !occupy_event && strcmp(argv[2], "snapshot")) return 2;
	barrier = !strcmp(argv[3], "barrier");
	if (!barrier && strcmp(argv[3], "hole")) return 2;
	if (local_event && barrier) return 2;
	shield_answer = atoi(argv[4]);
	if (shield_answer != 0 && shield_answer != 1) return 2;
	Ship.ship = ENTERPRISE; Ship.shipname = "Enterprise"; Ship.cond = GREEN;
	Ship.quadx = barrier ? 0 : 3; Ship.quady = 3;
	Ship.sectx = barrier ? 0 : 5; Ship.secty = 5;
	Ship.energy = 5000; Ship.shield = 1500; Ship.crew = 387; Ship.reserves = 10;
	Ship.warp = 5; Ship.warp2 = 25; Ship.warp3 = 125;
	Param.energy = 5000; Param.shield = 1500; Param.reserves = 10;
	Param.regenfac = 0.2; Param.warptime = 10; Param.time = 8; Param.shupengy = 40;
	Param.eventdly[E_SNAP] = 0.5; Param.klingpwr = 250;
	Param.eventdly[E_LRTB] = 25;
	Param.eventdly[E_KATSB] = 1; Param.eventdly[E_KDESB] = 3;
	Param.eventdly[E_ISSUE] = 1; Param.eventdly[E_ENSLV] = 0.5; Param.eventdly[E_REPRO] = 2;
	Now.date = 3200; Now.time = 10; Now.klings = base_event || issue_event || occupy_event ? 2 : 1;
	Now.resource = 10 * Now.klings;
	if (!barrier) Quad[3][3].holes = 1;
	Quad[7][7].klings = 1;
	if (issue_event || occupy_event) {
		Quad[1][4].klings = Quad[1][4].stars = Quad[1][4].qsystemname = 1;
		if (occupy_event) {
			Quad[1][4].qsystemname = Q_DISTRESSED | 1;
			Ship.distressed = 1;
		}
	}
	if (base_event) {
		int destination = local_event ? 4 : 2;
		Quad[destination][destination].bases = Quad[destination][destination].klings = 1;
		Quad[destination][destination].scanned = -1;
		Now.bases = 1;
		Now.base[0].x = Now.base[0].y = destination;
		if (local_event) {
			Quad[3][3].bases = 1;
			Now.bases = 2;
			Now.base[1].x = Now.base[1].y = 3;
			Etc.starbase.x = Etc.starbase.y = 0;
		}
	}
	memset(Sect, '.', sizeof(Sect)); Sect[Ship.sectx][Ship.secty] = ENTERPRISE;
	if (!barrier) Sect[5][6] = HOLE;
	if (local_event) Sect[0][0] = BASE;
	Event[0].evcode = E_LRTB; Event[0].date = tractor_event ? Now.date + offset : 3300;
	Now.eventptr[E_LRTB] = &Event[0];
	Event[1].evcode = start_event ? E_KATSB : issue_event ? E_ISSUE :
	    occupy_event ? (reproduce ? E_REPRO : E_ENSLV) | (hidden ? E_HIDDEN : 0) : base_event ? E_KDESB : E_SNAP;
	Event[1].date = Now.date + offset;
	if (tractor_event) Event[1].date = 3300;
	Event[1].x = occupy_event ? 1 : local_event ? 4 : 2;
	Event[1].y = occupy_event || local_event ? 4 : 2;
	if (occupy_event) Event[1].systemname = 1;
	Event[2].evcode = E_FIXDV; Event[2].systemname = PHASER; Event[2].date = 3201;
	if (hidden) {
		Event[4].evcode = E_FIXDV; Event[4].systemname = SSRADIO; Event[4].date = 3201;
	}
	Move.free = 1;
	warp(barrier ? 0 : 1, barrier ? 0 : 90, 0.2);
	events(0);
	fprintf(stderr, "{\"quadrant\":[%d,%d],\"sector\":[%d,%d],\"date\":%.17g,"
	    "\"timeLeft\":%.17g,\"energy\":%d,\"repair\":%.17g,"
	    "\"snapshot\":%s,\"eventActive\":%s,\"eventAt\":%.17g,"
	    "\"bases\":%d,\"shieldsUp\":%s,\"draws\":%d,"
	    "\"destructionPending\":%s,\"destructionAt\":%.17g,"
	    "\"occupationPending\":%s,\"occupationAt\":%.17g,"
	    "\"hidden\":%s,\"reproductionPending\":%s,\"reproductionHidden\":%s,"
	    "\"radioRepair\":%.17g,\"klingons\":%d,\"distressKlingons\":%d,\"sectors\":[",
	    Ship.quadx, Ship.quady, Ship.sectx, Ship.secty, Now.date, Now.time,
	    Ship.energy, Event[2].date, Game.snap ? "true" : "false",
	    Event[1].evcode ? "true" : "false", Event[1].date, Now.bases,
	    Ship.shldup ? "true" : "false", draws,
	    (Event[3].evcode & E_EVENT) == E_KDESB ? "true" : "false", Event[3].date,
	    (Event[3].evcode & E_EVENT) == E_ENSLV ? "true" : "false", Event[3].date,
	    Event[3].evcode & E_HIDDEN ? "true" : "false",
	    (Event[1].evcode & E_EVENT) == E_REPRO ? "true" : "false",
	    Event[1].evcode & E_HIDDEN ? "true" : "false", Event[4].date,
	    Now.klings, Quad[1][4].klings);
	for (x = 0; x < NSECTS; x++) {
		if (x) fputc(',', stderr);
		fputc('"', stderr);
		for (y = 0; y < NSECTS; y++) fputc(Sect[x][y], stderr);
		fputc('"', stderr);
	}
	fprintf(stderr, "]}\n");
	return 0;
}
