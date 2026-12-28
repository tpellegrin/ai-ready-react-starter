import {
  getNextApplicableStepPath,
  getNextStepPath,
  getOrderedStepKeys,
  getPrevStepPath,
  getStepIndex,
  isFlowId,
  parseFlowFromPath,
} from './fromPaths';

vi.mock('globals/paths', () => ({
  flowPaths: {
    order: {
      size: '/flow/order/size',
      engraving: '/flow/order/engraving',
      deliveryDate: '/flow/order/delivery-date',
    },
    survey: {
      __order: ['age', 'name'],
      name: '/flow/survey/name',
      age: '/flow/survey/age',
    },
  },
}));

describe('steps of a flow, read from its addresses', () => {
  it('knows which flow and step an address is', () => {
    expect(parseFlowFromPath('/flow/order/size')).toEqual({
      flowId: 'order',
      step: 'size',
    });
    for (const path of ['/', '/order/size', '/flow', '/flow/order']) {
      expect(parseFlowFromPath(path)).toEqual({});
    }
    expect(isFlowId('order')).toBe(true);
    expect(isFlowId('toString')).toBe(false);
  });

  it('goes through them in the order they are declared in', () => {
    expect(getNextStepPath('order', 'size')).toBe('/flow/order/engraving');
    expect(getPrevStepPath('order', 'engraving')).toBe('/flow/order/size');
    expect(getPrevStepPath('order', 'size')).toBeNull();
    expect(getNextStepPath('order', 'deliveryDate')).toBeNull();
  });

  it('or in an order of its own', () => {
    expect(getOrderedStepKeys('survey')).toEqual(['age', 'name']);
    expect(getNextStepPath('survey', 'age')).toBe('/flow/survey/name');
  });

  it('finds a step by what the address says', () => {
    expect(getStepIndex('order', 'delivery-date')).toMatchObject({ idx: 2 });
    expect(getPrevStepPath('order', 'delivery-date')).toBe(
      '/flow/order/engraving',
    );
  });

  it('has nowhere to go from a step or flow it does not know', () => {
    expect(getNextStepPath('order', 'color')).toBeNull();
    expect(getNextStepPath('returns', 'size')).toBeNull();
    expect(getNextApplicableStepPath('returns', 'size')).toBeNull();
  });

  it('skips steps that do not apply', () => {
    const guards = {
      engraving: (order: { isGift: boolean }) => order.isGift,
      deliveryDate: () => true,
    };
    const after = (isGift: boolean) =>
      getNextApplicableStepPath('order', 'size', { isGift }, guards);
    expect(after(true)).toBe('/flow/order/engraving');
    expect(after(false)).toBe('/flow/order/delivery-date');
    expect(
      getNextApplicableStepPath(
        'order',
        'size',
        { isGift: false },
        {
          engraving: () => false,
          deliveryDate: () => false,
        },
      ),
    ).toBeNull();
  });
});
