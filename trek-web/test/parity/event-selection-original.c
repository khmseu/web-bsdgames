#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "trek.h"

double franf(void)
{
	fprintf(stderr, "Unexpected random draw\n");
	exit(2);
}

void lose(int reason)
{
	(void)reason;
	fprintf(stderr, "Unexpected loss\n");
	exit(2);
}

int main(int argc, char **argv)
{
	if (argc != 5) return 2;
	Now.date = 3200; Now.time = 10; Now.resource = 10; Now.klings = 1;
	Move.resting = 1;
	if (strcmp(argv[1], "attack") == 0) {
		int slot = atoi(argv[3]);
		if (slot < 0 || slot > 1) return 2;
		Event[slot].evcode = atoi(argv[2]);
		Event[slot].date = 3200 + strtod(argv[4], NULL);
		Move.time = 0.75;
	} else {
		Event[0].evcode = atoi(argv[1]);
		Event[0].date = 3200 + strtod(argv[2], NULL);
		Event[1].evcode = atoi(argv[3]);
		Event[1].date = 3200 + strtod(argv[4], NULL);
		Move.time = 0.5;
	}
	events(0);
	return 0;
}
