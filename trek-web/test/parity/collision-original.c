#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "trek.h"

static int selected, selected_roll, decision, draws, duration_draws;
static double casualty_draw, first_duration, second_duration;

int ranf(int limit)
{
	double value;

	if (draws++ > 0) {
		if (limit != 100) {
			fprintf(stderr, "Unexpected random limit\n");
			exit(2);
		}
		return decision++ == selected ? selected_roll : 0;
	}
	value = casualty_draw * limit;
	return (int)value;
}

double franf(void)
{
	draws++;
	return duration_draws++ % 2 == 0 ? first_duration : second_duration;
}

unsigned int sleep(unsigned int seconds) { (void)seconds; return 0; }
void killk(int x, int y) { (void)x; (void)y; }
void killb(int x, int y) { (void)x; (void)y; }
void lose(int reason) { (void)reason; fprintf(stderr, "Unexpected loss\n"); exit(2); }

int main(int argc, char **argv)
{
	int i, existing, target;

	if (argc != 11) return 2;
	Game.skill = atoi(argv[1]);
	Ship.ship = atoi(argv[2]) ? QUEENE : ENTERPRISE;
	Ship.shipname = Ship.ship == QUEENE ? "Fairie Queene" : "Enterprise";
	Ship.crew = atoi(argv[3]);
	casualty_draw = strtod(argv[4], NULL);
	selected = atoi(argv[5]); selected_roll = atoi(argv[6]);
	first_duration = strtod(argv[7], NULL); second_duration = strtod(argv[8], NULL);
	existing = atoi(argv[9]); target = atoi(argv[10]);
	if (Game.skill < 1 || Game.skill > 6 || casualty_draw < 0 || casualty_draw >= 1 ||
	    selected < -1 || selected >= NDEV || selected_roll < 0 || selected_roll >= 100 ||
	    existing < -1 || existing >= 14 || (target != 0 && target != 1))
		return 2;
	Ship.cond = GREEN; Ship.shldup = 1; Ship.quadx = Ship.quady = 3;
	Now.date = 3200;
	for (i = 0; i < NDEV; i++)
		Param.damfac[i] = Device[i].name[0] == '*' ? 0 : log(Game.skill + 0.5);
	if (existing >= 0) {
		Event[0].evcode = E_FIXDV;
		Event[0].systemname = existing;
		Event[0].date = 3210.25;
	}
	Sect[5][6] = target ? KLINGON : BASE;
	ram(5, 6);
	fprintf(stderr, "{\"casualties\":%d,\"crew\":%d,\"shieldsUp\":%s,\"draws\":%d,\"repairs\":[",
	    Game.deaths, Ship.crew, Ship.shldup ? "true" : "false", draws);
	for (i = 0; i < NDEV; i++) {
		int j;
		if (i) fputc(',', stderr);
		for (j = 0; j < MAXEVENTS; j++)
			if (Event[j].evcode == E_FIXDV && Event[j].systemname == i)
				break;
		if (j == MAXEVENTS) fputs("null", stderr);
		else fprintf(stderr, "%.17g", Event[j].date);
	}
	fputs("]}\n", stderr);
	return 0;
}
