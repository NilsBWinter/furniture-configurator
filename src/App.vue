<script setup lang="ts">
const version = __APP_VERSION__;
</script>

<template>
	<router-view />
	<footer class="app-footer">v{{ version }}</footer>
</template>

<style lang="scss">
:root {
	--color-primary: #a60d0d;
	--color-primary-dark: #400101;
	--color-primary-light1: #f20505;
	--color-secondary: #f21d2f;
	--color-primary-light: #ff620f;
	--color-background: #d9d5d2;
}

#app {
	font-family: Avenir, Helvetica, Arial, sans-serif;
	-webkit-font-smoothing: antialiased;
	-moz-osx-font-smoothing: grayscale;
	text-align: center;
	color: #2c3e50;
}

// Oruga theme (@oruga-ui/theme-oruga) colours, mapped to the app palette.
// The theme declares its variables on the component classes, so they are
// overridden there; `#app` makes these win over the theme (and its variants).
#app {
	.o-button {
		--oruga-button-background-color: var(--color-primary-light);
		--oruga-button-hover-background-color: var(--color-primary-light);
		--oruga-button-color: var(--color-primary-dark);
		--oruga-button-hover-color: var(--color-primary-dark);
		--oruga-button-border-color: var(--color-primary-dark);
		--oruga-button-hover-border-color: var(--color-primary-dark);
	}

	.o-input {
		--oruga-input-background-color: var(--color-primary-light);
		--oruga-input-color: var(--color-primary-dark);
		--oruga-input-border-color: var(--color-primary-dark);
	}

	.o-select {
		--oruga-select-background-color: var(--color-primary-light);
		--oruga-select-color: var(--color-primary-dark);
		--oruga-select-border-color: var(--color-primary-dark);
	}

	.o-checkbox {
		--oruga-checkbox-background-color: var(--color-primary-light);
		--oruga-checkbox-active-background-color: var(--color-primary-light);
		--oruga-checkbox-border-color: var(--color-primary-dark);
	}
}

option {
	background-color: var(--color-primary-light);
	color: var(--color-primary-dark);
}

.o-button {
	margin-left: 8px;
	margin-right: 8px;
}

.o-icon {
	color: var(--color-primary-dark);
}

.o-field {
	display: flex;
	align-items: center;
	max-width: 540px;

	.o-field__label {
		align-self: center;
		text-align: left;

		padding-right: 16px;
		width: 150px;
	}

	.o-input,
	.o-select {
		width: 300px;
		margin-right: 8px;
	}

	.o-input__input,
	.o-select__input {
		width: 100%;
	}
}

.icon {
	height: 24px;
}

.app-footer {
	padding: 30px 0 16px;
	font-size: 0.75rem;
	color: var(--color-background);
	opacity: 0.8;
}

.hint {
	max-width: 540px;
	margin: 0 auto 16px;
	font-size: 0.9em;
	text-align: left;
}

.engrave-color {
	color: #ff0000;
	font-weight: bold;
}

.print-only {
	display: none;
}

@media print {
	body.printing * {
		visibility: hidden;
	}

	body.printing .print-target,
	body.printing .print-target * {
		visibility: visible;
	}

	body.printing .print-target {
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		color: black;
	}

	body.printing .hint {
		max-width: 540px;
		margin: 0 auto 16px;
		font-size: 0.9em;
		text-align: left;
	}

	.engrave-color {
		color: #ff0000;
		font-weight: bold;
	}

	.print-only {
		display: block;
	}

	html {
		background: white !important;
	}
}

html {
	background-color: grey;

	h1 {
		font-size: 4em;
	}
}
</style>
