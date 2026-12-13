// A props-style interface with a method-style handler, and a caller that passes a handler for a
// narrower value than the component sends.
export interface SelectProps {
  value: string | number;
  onChange(value: string | number): void;
}

const render = (props: SelectProps): void => {
  props.onChange(props.value);
};

render({
  onChange(value: string) {
    console.log(value.toUpperCase());
  },
  value: 1,
});
